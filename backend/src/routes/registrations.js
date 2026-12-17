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

// GET /api/registrations/my — user's registrations & payment statuses
router.get('/my', authenticate, async (req, res) => {
  const playerId = req.user.user_id;

  try {
    const result = await pool.query(
      `SELECT r.registration_id, r.event_id, r.player_id,
              r.registration_date, r.registration_status,
              e.title, e.event_type, e.status AS event_status, e.gor_id,
              g.gor_name, g.city,
              cs.split_id, cs.amount_due, cs.created_at AS split_created_at,
              COALESCE(ps.total_verified, 0) AS total_verified,
              COALESCE(ps.pending_amount, 0) AS pending_amount,
              COALESCE(ps.remaining_due, cs.amount_due) AS remaining_due,
              COALESCE(ps.payment_state, 'Belum lunas') AS payment_state
       FROM registrations r
       JOIN events e        ON e.event_id = r.event_id
       JOIN gor g           ON g.gor_id = e.gor_id
       JOIN cost_splits cs  ON cs.registration_id = r.registration_id
       LEFT JOIN v_payment_status ps ON ps.registration_id = r.registration_id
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

module.exports = router;
