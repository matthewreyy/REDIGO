const express = require('express');
const { pool } = require('../db');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// GET /api/gors — list all GORs with manager info (public, never exposes password_hash)
router.get('/', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT g.gor_id, g.manager_id, g.gor_name, g.address, g.city, g.phone_contact,
              u.name AS manager_name, u.email AS manager_email,
              COUNT(c.court_id)::int AS total_courts
       FROM gor g
       JOIN users u ON u.user_id = g.manager_id
       LEFT JOIN courts c ON c.gor_id = g.gor_id
       GROUP BY g.gor_id, g.manager_id, g.gor_name, g.address, g.city, g.phone_contact,
                u.name, u.email
       ORDER BY g.gor_id ASC`,
    );

    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil daftar GOR.');
  }
});

module.exports = router;
