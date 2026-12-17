const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// POST /api/host-requests — player submits request to become Host
router.post('/', authenticate, async (req, res) => {
  const userId = req.user.user_id;
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim()
      : null;

  try {
    // Check if user already has 'host' role in database
    const hostRoleCheck = await pool.query(
      `SELECT 1
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = $1 AND r.role_name = 'host'
       LIMIT 1`,
      [userId],
    );
    if (hostRoleCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Anda sudah memiliki role Host.' });
    }

    // Check if user already has a pending host request
    const pendingCheck = await pool.query(
      `SELECT request_id
       FROM host_requests
       WHERE user_id = $1 AND status = 'pending'
       LIMIT 1`,
      [userId],
    );
    if (pendingCheck.rows.length > 0) {
      return res.status(400).json({
        error: 'Pengajuan role Host Anda masih menunggu konfirmasi Admin.',
      });
    }

    const inserted = await pool.query(
      `INSERT INTO host_requests (user_id, reason, status)
       VALUES ($1, $2, 'pending')
       RETURNING request_id, user_id, reason, status, reviewed_by, created_at, reviewed_at`,
      [userId, reason],
    );

    return res.status(201).json({
      message: 'Pengajuan role Host berhasil dikirim dan menunggu konfirmasi Admin.',
      request: inserted.rows[0],
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengirim pengajuan role Host.');
  }
});

// GET /api/host-requests/my — latest host request status for logged-in user
router.get('/my', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT request_id, user_id, reason, status, reviewed_by, created_at, reviewed_at
       FROM host_requests
       WHERE user_id = $1
       ORDER BY created_at DESC, request_id DESC
       LIMIT 1`,
      [req.user.user_id],
    );

    return res.json({
      request: result.rows[0] || null,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal memuat status pengajuan Host.');
  }
});

// GET /api/host-requests — (admin only) list all host requests with user info
router.get('/', authenticate, requireRole('admin'), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT hr.request_id, hr.user_id, hr.reason, hr.status,
              hr.reviewed_by, hr.created_at, hr.reviewed_at,
              u.name AS user_name, u.email AS user_email, u.phone_number AS user_phone
       FROM host_requests hr
       JOIN users u ON u.user_id = hr.user_id
       ORDER BY CASE WHEN hr.status = 'pending' THEN 0 ELSE 1 END,
                hr.created_at DESC`,
    );

    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal memuat daftar pengajuan Host.');
  }
});

// PATCH /api/host-requests/:id/approve — (admin only) approve & grant 'host' role
router.patch(
  '/:id/approve',
  authenticate,
  requireRole('admin'),
  async (req, res) => {
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'ID pengajuan tidak valid.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const updated = await client.query(
        `UPDATE host_requests
         SET status = 'approved',
             reviewed_by = $2,
             reviewed_at = NOW()
         WHERE request_id = $1
           AND status = 'pending'
         RETURNING request_id, user_id, reason, status, reviewed_by, created_at, reviewed_at`,
        [requestId, req.user.user_id],
      );

      if (updated.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Pengajuan tidak ditemukan atau sudah diproses.',
        });
      }

      const approvedRequest = updated.rows[0];

      const hostRoleRes = await client.query(
        `SELECT role_id FROM roles WHERE role_name = 'host'`,
      );
      if (hostRoleRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res
          .status(500)
          .json({ error: 'Role host belum tersedia di database.' });
      }

      await client.query(
        `INSERT INTO user_roles (user_id, role_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [approvedRequest.user_id, hostRoleRes.rows[0].role_id],
      );

      await client.query('COMMIT');

      return res.json({
        message: 'Pengajuan role Host disetujui.',
        request: approvedRequest,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return handlePgError(err, res, 'Gagal menyetujui pengajuan Host.');
    } finally {
      client.release();
    }
  },
);

// PATCH /api/host-requests/:id/reject — (admin only) reject pending host request
router.patch(
  '/:id/reject',
  authenticate,
  requireRole('admin'),
  async (req, res) => {
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'ID pengajuan tidak valid.' });
    }

    try {
      const updated = await pool.query(
        `UPDATE host_requests
         SET status = 'rejected',
             reviewed_by = $2,
             reviewed_at = NOW()
         WHERE request_id = $1
           AND status = 'pending'
         RETURNING request_id, user_id, reason, status, reviewed_by, created_at, reviewed_at`,
        [requestId, req.user.user_id],
      );

      if (updated.rows.length === 0) {
        return res.status(400).json({
          error: 'Pengajuan tidak ditemukan atau sudah diproses.',
        });
      }

      return res.json({
        message: 'Pengajuan role Host ditolak.',
        request: updated.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal menolak pengajuan Host.');
    }
  },
);

module.exports = router;
