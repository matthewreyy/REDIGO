const jwt = require('jsonwebtoken');
const { pool } = require('../db');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'redigo_dev_secret_change_me';
}

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token autentikasi tidak ditemukan.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Token autentikasi kosong.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return res
      .status(401)
      .json({ error: 'Token autentikasi tidak valid atau sudah kedaluwarsa.' });
  }

  const userId = Number(decoded.user_id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: 'Token autentikasi tidak valid.' });
  }

  try {
    const userRes = await pool.query(
      `SELECT user_id, name, email, phone_number, created_at
       FROM users
       WHERE user_id = $1`,
      [userId],
    );

    if (userRes.rows.length === 0) {
      return res
        .status(401)
        .json({ error: 'Sesi tidak valid. Akun pengguna tidak ditemukan.' });
    }

    const rolesRes = await pool.query(
      `SELECT r.role_name
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = $1
       ORDER BY r.role_id`,
      [userId],
    );

    const userRow = userRes.rows[0];
    req.user = {
      user_id: Number(userRow.user_id),
      name: userRow.name,
      email: userRow.email,
      phone_number: userRow.phone_number,
      created_at: userRow.created_at,
      roles: rolesRes.rows.map((row) => row.role_name),
    };

    return next();
  } catch (err) {
    console.error('[Auth Middleware Error]', err);
    return res
      .status(500)
      .json({ error: 'Gagal memverifikasi sesi pengguna dari database.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    }
    // req.user.roles is always loaded fresh from DB in authenticate()
    const userRoles = Array.isArray(req.user.roles) ? req.user.roles : [];
    const hasAccess = allowedRoles.some((role) => userRoles.includes(role));
    if (!hasAccess) {
      return res.status(403).json({
        error: `Akses ditolak. Diperlukan peran: ${allowedRoles.join(', ')}.`,
      });
    }
    return next();
  };
}

module.exports = {
  authenticate,
  requireRole,
  getJwtSecret,
};
