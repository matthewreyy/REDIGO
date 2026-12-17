const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'redigo_dev_secret_change_me';
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token autentikasi tidak ditemukan.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Token autentikasi kosong.' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      user_id: Number(decoded.user_id),
      roles: Array.isArray(decoded.roles) ? decoded.roles : [],
    };
    return next();
  } catch {
    return res
      .status(401)
      .json({ error: 'Token autentikasi tidak valid atau sudah kedaluwarsa.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    }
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
