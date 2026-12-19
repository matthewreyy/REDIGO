const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { authenticate, getJwtSecret } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

function signToken(userId, roles) {
  return jwt.sign({ user_id: userId, roles }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function fetchUserRoles(client, userId) {
  const result = await client.query(
    `SELECT r.role_name
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE ur.user_id = $1
     ORDER BY r.role_id`,
    [userId],
  );
  return result.rows.map((row) => row.role_name);
}

async function updateOwnProfile(req, res) {
  const userId = req.user.user_id;
  const { name, phone_number, email } = req.body || {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const trimmedPhone =
    typeof phone_number === 'string' ? phone_number.trim() : '';
  const hasEmail = typeof email === 'string' && email.trim().length > 0;
  const normalizedEmail = hasEmail ? email.trim().toLowerCase() : null;

  if (!trimmedName) {
    return res.status(400).json({ error: 'Nama lengkap tidak boleh kosong.' });
  }
  if (!trimmedPhone) {
    return res.status(400).json({ error: 'Nomor telepon tidak boleh kosong.' });
  }

  try {
    if (normalizedEmail) {
      const dupCheck = await pool.query(
        'SELECT user_id FROM users WHERE LOWER(email) = $1 AND user_id <> $2',
        [normalizedEmail, userId],
      );
      if (dupCheck.rows.length > 0) {
        return res
          .status(409)
          .json({ error: 'Alamat email tersebut sudah digunakan oleh akun lain.' });
      }
    }

    const updatedRes = await pool.query(
      `UPDATE users
       SET name = $1,
           phone_number = $2,
           email = COALESCE($3, email)
       WHERE user_id = $4
       RETURNING user_id, name, email, phone_number, created_at`,
      [trimmedName, trimmedPhone, normalizedEmail, userId],
    );

    if (updatedRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }

    const roles = await fetchUserRoles(pool, userId);

    return res.json({
      message: 'Profil berhasil diperbarui.',
      user: {
        ...updatedRes.rows[0],
        roles,
      },
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal memperbarui profil pengguna.');
  }
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, password, phone_number, as_host, host_reason } =
    req.body || {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail =
    typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';
  const phone =
    typeof phone_number === 'string' && phone_number.trim()
      ? phone_number.trim()
      : '081200000000';
  const wantsHost = Boolean(as_host);
  const trimmedReason =
    typeof host_reason === 'string' && host_reason.trim()
      ? host_reason.trim()
      : null;

  if (!trimmedName || !normalizedEmail || !rawPassword) {
    return res
      .status(400)
      .json({ error: 'Nama lengkap, email, dan password wajib diisi.' });
  }

  if (rawPassword.length < 6) {
    return res
      .status(400)
      .json({ error: 'Password minimal harus terdiri dari 6 karakter.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(
      'SELECT user_id FROM users WHERE LOWER(email) = $1',
      [normalizedEmail],
    );
    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');
      return res
        .status(409)
        .json({ error: 'Email tersebut sudah terdaftar. Silakan masuk.' });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, phone_number)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id, name, email, phone_number, created_at`,
      [trimmedName, normalizedEmail, passwordHash, phone],
    );
    const createdUser = userResult.rows[0];

    // Always grant default 'player' role ONLY (never grant 'host' directly)
    const roleResult = await client.query(
      `SELECT role_id FROM roles WHERE role_name = 'player'`,
    );
    if (roleResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res
        .status(500)
        .json({ error: 'Role default player belum tersedia di database.' });
    }

    await client.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)',
      [createdUser.user_id, roleResult.rows[0].role_id],
    );

    let hostRequest = null;
    if (wantsHost) {
      const hrRes = await client.query(
        `INSERT INTO host_requests (user_id, reason, status)
         VALUES ($1, $2, 'pending')
         RETURNING request_id, user_id, reason, status, reviewed_by, created_at, reviewed_at`,
        [createdUser.user_id, trimmedReason],
      );
      hostRequest = hrRes.rows[0];
    }

    await client.query('COMMIT');

    const roles = ['player'];
    const token = signToken(createdUser.user_id, roles);

    return res.status(201).json({
      token,
      user: {
        ...createdUser,
        roles,
      },
      host_request: hostRequest,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return handlePgError(err, res, 'Gagal mendaftarkan akun baru.');
  } finally {
    client.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  const normalizedEmail =
    typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail) {
    return res.status(400).json({ error: 'Email wajib diisi.' });
  }

  try {
    const userResult = await pool.query(
      `SELECT user_id, name, email, password_hash, phone_number, created_at
       FROM users
       WHERE LOWER(email) = $1`,
      [normalizedEmail],
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }

    const userRow = userResult.rows[0];

    // Bypass password check ONLY for seeded demo rows whose password_hash contains 'contohhash'
    const isDemoAccount =
      typeof userRow.password_hash === 'string' &&
      userRow.password_hash.includes('contohhash');

    if (!isDemoAccount) {
      if (!rawPassword) {
        return res.status(401).json({ error: 'Email atau password salah' });
      }
      const isMatch = await bcrypt.compare(rawPassword, userRow.password_hash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Email atau password salah' });
      }
    }

    const roles = await fetchUserRoles(pool, userRow.user_id);
    if (roles.length === 0) {
      return res
        .status(403)
        .json({ error: 'Akun ini belum memiliki peran aktif di sistem.' });
    }

    const token = signToken(userRow.user_id, roles);

    return res.json({
      token,
      user: {
        user_id: userRow.user_id,
        name: userRow.name,
        email: userRow.email,
        phone_number: userRow.phone_number,
        created_at: userRow.created_at,
        roles,
      },
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal memproses login.');
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  return res.json({
    user: {
      user_id: req.user.user_id,
      name: req.user.name,
      email: req.user.email,
      phone_number: req.user.phone_number,
      created_at: req.user.created_at,
      roles: req.user.roles,
    },
  });
});

// PUT /api/auth/me
router.put('/me', authenticate, updateOwnProfile);

module.exports = router;
module.exports.updateOwnProfile = updateOwnProfile;
