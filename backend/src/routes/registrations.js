const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// POST /api/registrations — CALL sp_register_player($1, $2)
router.post('/', authenticate, async (req, res) => {
  const eventId = Number(req.body?.event_id);
  const playerId = req.user.user_id;

  if (!Number.isInteger(eventId) || eventId <= 0) {
    return res.status(400).json({ error: 'event_id tidak valid.' });
  }

  try {
    await pool.query('CALL sp_register_player($1, $2)', [eventId, playerId]);

    const regRes = await pool.query(
      `SELECT r.registration_id, r.event_id, r.player_id, r.registration_date, r.registration_status,
              cs.split_id, cs.amount_due, cs.created_at AS split_created_at
       FROM registrations r
       JOIN cost_splits cs ON cs.registration_id = r.registration_id
       WHERE r.event_id = $1
         AND r.player_id = $2
         AND r.registration_status <> 'cancelled'
       ORDER BY r.registration_id DESC
       LIMIT 1`,
      [eventId, playerId],
    );

    return res.status(201).json({
      message: 'Pendaftaran berhasil dibuat.',
      registration: regRes.rows[0] || null,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mendaftar ke event.');
  }
});

// GET /api/registrations/my — user's active registrations & live payment statuses from v_payment_status
router.get('/my', authenticate, async (req, res) => {
  const playerId = req.user.user_id;

  try {
    const result = await pool.query(
      `SELECT r.registration_id, r.event_id, r.player_id,
              r.registration_date, r.registration_status,
              e.title, e.event_type, e.status AS event_status, e.gor_id,
              e.host_id, e.description, e.rules, e.max_participants,
              e.court_fee, e.shuttlecock_fee, e.other_fee, e.created_at AS event_created_at,
              td.registration_fee,
              g.gor_name, g.city,
              u.name AS player_name,
              cs.split_id, cs.amount_due, cs.created_at AS split_created_at,
              COALESCE(ps.total_verified, 0) AS total_verified,
              COALESCE(ps.pending_amount, 0) AS pending_amount,
              COALESCE(ps.remaining_due, cs.amount_due) AS remaining_due,
              COALESCE(ps.payment_state, 'Belum lunas') AS payment_state
       FROM registrations r
       JOIN events e        ON e.event_id = r.event_id
       JOIN gor g           ON g.gor_id = e.gor_id
       JOIN users u         ON u.user_id = r.player_id
       JOIN cost_splits cs  ON cs.registration_id = r.registration_id
       LEFT JOIN tournament_details td ON td.event_id = e.event_id
       LEFT JOIN v_payment_status ps   ON ps.registration_id = r.registration_id
       WHERE r.player_id = $1
         AND r.registration_status <> 'cancelled'
       ORDER BY r.registration_date DESC`,
      [playerId],
    );

    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil daftar pendaftaran.');
  }
});

// PATCH /api/registrations/:id/cancel — cancel an active registration (owner or admin)
router.patch('/:id/cancel', authenticate, async (req, res) => {
  const registrationId = Number(req.params.id);
  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return res.status(400).json({ error: 'ID pendaftaran tidak valid.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const regRes = await client.query(
      `SELECT r.registration_id, r.event_id, r.player_id, r.registration_status,
              e.status AS event_status, e.max_participants
       FROM registrations r
       JOIN events e ON e.event_id = r.event_id
       WHERE r.registration_id = $1
       FOR UPDATE OF r`,
      [registrationId],
    );

    if (regRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Data pendaftaran tidak ditemukan.' });
    }

    const reg = regRes.rows[0];
    const isAdmin = req.user.roles.includes('admin');
    if (Number(reg.player_id) !== req.user.user_id && !isAdmin) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        error: 'Anda tidak berhak membatalkan pendaftaran pengguna lain.',
      });
    }

    if (reg.registration_status === 'cancelled') {
      await client.query('ROLLBACK');
      return res
        .status(400)
        .json({ error: 'Pendaftaran sudah dibatalkan sebelumnya.' });
    }

    if (reg.event_status === 'completed') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Pendaftaran pada kegiatan yang sudah selesai tidak dapat dibatalkan.',
      });
    }

    if (!isAdmin) {
      const verifiedPayRes = await client.query(
        `SELECT COALESCE(SUM(amount_paid), 0) AS total_verified
         FROM payments
         WHERE registration_id = $1 AND payment_status = 'verified'`,
        [registrationId],
      );
      if (Number(verifiedPayRes.rows[0]?.total_verified || 0) > 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error:
            'Pendaftaran dengan pembayaran terverifikasi tidak dapat dibatalkan sendiri. Hubungi Host atau Admin.',
        });
      }
    }

    const updatedRes = await client.query(
      `UPDATE registrations
       SET registration_status = 'cancelled'
       WHERE registration_id = $1
       RETURNING registration_id, event_id, player_id, registration_date, registration_status`,
      [registrationId],
    );

    // If event was full, reopen it when an active slot frees up
    if (reg.event_status === 'full') {
      const activeCountRes = await client.query(
        `SELECT COUNT(*)::int AS active_count
         FROM registrations
         WHERE event_id = $1 AND registration_status <> 'cancelled'`,
        [reg.event_id],
      );
      if (
        Number(activeCountRes.rows[0]?.active_count || 0) <
        Number(reg.max_participants)
      ) {
        await client.query(
          `UPDATE events SET status = 'open' WHERE event_id = $1`,
          [reg.event_id],
        );
      }
    }

    await client.query('COMMIT');

    return res.json({
      message: 'Pendaftaran berhasil dibatalkan.',
      registration: updatedRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return handlePgError(err, res, 'Gagal membatalkan pendaftaran.');
  } finally {
    client.release();
  }
});

module.exports = router;
