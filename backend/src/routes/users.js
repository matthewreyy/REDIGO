const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');
const { updateOwnProfile } = require('./auth');

const router = express.Router();

const VALID_ROLES = new Set(['player', 'host', 'gor_manager', 'admin']);

// PATCH /api/users/me — authenticated user updates own profile
router.patch('/me', authenticate, updateOwnProfile);

// GET /api/users — (admin only) list all users with active roles array (never exposes password_hash)
router.get('/', authenticate, requireRole('admin'), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.user_id, u.name, u.email, u.phone_number, u.created_at,
              COALESCE(
                ARRAY_AGG(r.role_name ORDER BY r.role_id)
                FILTER (WHERE r.role_name IS NOT NULL),
                '{}'::varchar[]
              ) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.user_id
       LEFT JOIN roles r       ON r.role_id = ur.role_id
       GROUP BY u.user_id, u.name, u.email, u.phone_number, u.created_at
       ORDER BY u.user_id ASC`,
    );

    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil daftar pengguna.');
  }
});

// PUT /api/users/:id/roles — (admin only) replace user's roles atomically
router.put(
  '/:id/roles',
  authenticate,
  requireRole('admin'),
  async (req, res) => {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({ error: 'ID pengguna tidak valid.' });
    }

    const rawRoles = req.body?.roles;
    if (!Array.isArray(rawRoles)) {
      return res
        .status(400)
        .json({ error: 'Daftar peran (roles) harus berupa array.' });
    }

    const uniqueRoles = Array.from(
      new Set(
        rawRoles
          .filter((r) => typeof r === 'string')
          .map((r) => r.trim().toLowerCase()),
      ),
    );

    if (uniqueRoles.length === 0) {
      return res.status(400).json({
        error: 'Setiap pengguna minimal harus memiliki 1 peran aktif.',
      });
    }

    const invalidRole = uniqueRoles.find((r) => !VALID_ROLES.has(r));
    if (invalidRole) {
      return res
        .status(400)
        .json({ error: `Peran "${invalidRole}" tidak valid.` });
    }

    if (targetUserId === req.user.user_id && !uniqueRoles.includes('admin')) {
      return res.status(400).json({
        error: 'Admin tidak dapat mencabut peran admin dari dirinya sendiri.',
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const userCheck = await client.query(
        'SELECT user_id, name, email, phone_number, created_at FROM users WHERE user_id = $1 FOR UPDATE',
        [targetUserId],
      );
      if (userCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      }

      const roleRowsRes = await client.query(
        'SELECT role_id, role_name FROM roles WHERE role_name = ANY($1::varchar[]) ORDER BY role_id ASC',
        [uniqueRoles],
      );

      if (roleRowsRes.rows.length !== uniqueRoles.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Sebagian peran yang diminta belum tersedia di database.',
        });
      }

      await client.query('DELETE FROM user_roles WHERE user_id = $1', [
        targetUserId,
      ]);

      for (const roleRow of roleRowsRes.rows) {
        await client.query(
          'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)',
          [targetUserId, roleRow.role_id],
        );
      }

      await client.query('COMMIT');

      const assignedNames = roleRowsRes.rows.map((r) => r.role_name);
      return res.json({
        message: 'Peran pengguna berhasil diperbarui.',
        user: {
          ...userCheck.rows[0],
          roles: assignedNames,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return handlePgError(err, res, 'Gagal memperbarui peran pengguna.');
    } finally {
      client.release();
    }
  },
);

module.exports = router;
