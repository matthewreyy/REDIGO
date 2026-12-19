const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// POST /api/payments — insert pending payment (trg_validate_tournament_full_payment enforces rules)
router.post('/', authenticate, async (req, res) => {
  const registrationId = Number(req.body?.registration_id);
  const amountPaid = Number(req.body?.amount_paid);
  const paymentMethod = req.body?.payment_method;

  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return res.status(400).json({ error: 'registration_id tidak valid.' });
  }
  if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
    return res
      .status(400)
      .json({ error: 'Nominal pembayaran harus lebih dari Rp 0.' });
  }
  if (!['QRIS', 'Transfer Bank', 'Tunai'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
  }

  try {
    const regCheck = await pool.query(
      `SELECT r.registration_id, r.player_id, r.registration_status,
              cs.amount_due,
              COALESCE(ps.total_verified, 0) AS total_verified,
              COALESCE(ps.pending_amount, 0) AS pending_amount
       FROM registrations r
       JOIN cost_splits cs ON cs.registration_id = r.registration_id
       LEFT JOIN v_payment_status ps ON ps.registration_id = r.registration_id
       WHERE r.registration_id = $1`,
      [registrationId],
    );

    if (regCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Data pendaftaran tidak ditemukan.' });
    }

    const reg = regCheck.rows[0];
    const isAdmin = req.user.roles.includes('admin');
    if (Number(reg.player_id) !== req.user.user_id && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Anda tidak berhak membayar pendaftaran pengguna lain.' });
    }
    if (reg.registration_status === 'cancelled') {
      return res
        .status(400)
        .json({ error: 'Pendaftaran sudah dibatalkan.' });
    }

    const amountDue = Number(reg.amount_due);
    const totalVerified = Number(reg.total_verified);
    const pendingAmount = Number(reg.pending_amount);
    const uncoveredDue = Math.max(
      0,
      Math.round((amountDue - (totalVerified + pendingAmount)) * 100) / 100,
    );

    if (totalVerified >= amountDue) {
      return res
        .status(400)
        .json({ error: 'Tagihan untuk kegiatan ini sudah lunas.' });
    }

    if (uncoveredDue <= 0) {
      return res.status(400).json({
        error:
          'Seluruh tagihan sudah dikirim dan sedang menunggu verifikasi Host.',
      });
    }

    if (amountPaid > uncoveredDue) {
      return res.status(400).json({
        error: `Nominal pembayaran melebihi sisa tagihan yang belum dibayarkan (maksimal Rp ${uncoveredDue.toLocaleString('id-ID')}).`,
      });
    }

    const inserted = await pool.query(
      `INSERT INTO payments (registration_id, amount_paid, payment_method, payment_status)
       VALUES ($1, $2, $3, 'pending')
       RETURNING payment_id, registration_id, amount_paid, payment_method, payment_status, payment_date`,
      [registrationId, amountPaid, paymentMethod],
    );

    return res.status(201).json({
      message: 'Pembayaran tercatat dan menunggu verifikasi Host.',
      payment: inserted.rows[0],
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mencatat pembayaran.');
  }
});

// GET /api/payments/pending — (host/admin) list pending payments with event & player info
router.get(
  '/pending',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const isAdmin = req.user.roles.includes('admin');

    try {
      const result = await pool.query(
        `SELECT p.payment_id, p.registration_id, p.amount_paid, p.payment_method,
                p.payment_status, p.payment_date,
                r.event_id, r.player_id, r.registration_status,
                e.title AS event_title, e.event_type, e.host_id,
                u.name AS player_name, u.email AS player_email,
                cs.amount_due
         FROM payments p
         JOIN registrations r ON r.registration_id = p.registration_id
         JOIN events e        ON e.event_id = r.event_id
         JOIN users u         ON u.user_id = r.player_id
         JOIN cost_splits cs  ON cs.registration_id = r.registration_id
         WHERE p.payment_status = 'pending'
           AND ($1::boolean OR e.host_id = $2)
         ORDER BY p.payment_date DESC`,
        [isAdmin, req.user.user_id],
      );

      return res.json(result.rows);
    } catch (err) {
      return handlePgError(err, res, 'Gagal mengambil daftar pembayaran pending.');
    }
  },
);

// PATCH /api/payments/:id/verify — (host owner or admin) CALL sp_verify_payment($1)
router.patch(
  '/:id/verify',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const paymentId = Number(req.params.id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({ error: 'ID pembayaran tidak valid.' });
    }

    try {
      const ownerCheck = await pool.query(
        `SELECT p.payment_id, e.host_id
         FROM payments p
         JOIN registrations r ON r.registration_id = p.registration_id
         JOIN events e        ON e.event_id = r.event_id
         WHERE p.payment_id = $1`,
        [paymentId],
      );

      if (ownerCheck.rows.length === 0) {
        return res.status(404).json({ error: 'Pembayaran tidak ditemukan.' });
      }

      const isAdmin = req.user.roles.includes('admin');
      if (!isAdmin && Number(ownerCheck.rows[0].host_id) !== req.user.user_id) {
        return res.status(403).json({
          error: 'Anda tidak berhak memverifikasi pembayaran untuk event milik Host lain.',
        });
      }

      await pool.query('CALL sp_verify_payment($1)', [paymentId]);

      const updated = await pool.query(
        'SELECT * FROM payments WHERE payment_id = $1',
        [paymentId],
      );

      return res.json({
        message: 'Pembayaran berhasil diverifikasi.',
        payment: updated.rows[0] || null,
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal memverifikasi pembayaran.');
    }
  },
);

// PATCH /api/payments/:id/reject — (host owner or admin) reject pending payment
router.patch(
  '/:id/reject',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const paymentId = Number(req.params.id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({ error: 'ID pembayaran tidak valid.' });
    }

    try {
      const ownerCheck = await pool.query(
        `SELECT p.payment_id, e.host_id
         FROM payments p
         JOIN registrations r ON r.registration_id = p.registration_id
         JOIN events e        ON e.event_id = r.event_id
         WHERE p.payment_id = $1`,
        [paymentId],
      );

      if (ownerCheck.rows.length === 0) {
        return res.status(404).json({ error: 'Pembayaran tidak ditemukan.' });
      }

      const isAdmin = req.user.roles.includes('admin');
      if (!isAdmin && Number(ownerCheck.rows[0].host_id) !== req.user.user_id) {
        return res.status(403).json({
          error: 'Anda tidak berhak menolak pembayaran untuk event milik Host lain.',
        });
      }

      const updated = await pool.query(
        `UPDATE payments
         SET payment_status = 'rejected'
         WHERE payment_id = $1
           AND payment_status = 'pending'
         RETURNING payment_id, registration_id, amount_paid, payment_method, payment_status, payment_date`,
        [paymentId],
      );

      if (updated.rows.length === 0) {
        return res.status(400).json({
          error: 'Pembayaran tidak ditemukan atau sudah diproses.',
        });
      }

      return res.json({
        message: 'Pembayaran ditolak.',
        payment: updated.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal menolak pembayaran.');
    }
  },
);

module.exports = router;
