const express = require('express');
const { pool } = require('../db');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// GET /api/courts — 18 courts + GOR info + v_court_usage_history + available slots
router.get('/', async (_req, res) => {
  try {
    const [courtsRes, usageHistoryRes, availableSlotsRes] = await Promise.all([
      pool.query(
        `SELECT c.court_id, c.gor_id, c.court_number, c.floor_type, c.hourly_price,
                g.gor_name, g.address, g.city, g.phone_contact, g.manager_id
         FROM courts c
         JOIN gor g ON g.gor_id = c.gor_id
         ORDER BY c.gor_id ASC, c.court_id ASC`,
      ),
      pool.query(
        `SELECT gor_name, court_number, date, start_time, end_time,
                status, event_title, event_type
         FROM v_court_usage_history`,
      ),
      pool.query(
        `SELECT cs.schedule_id, cs.court_id, cs.event_id, cs.date,
                cs.start_time, cs.end_time, cs.status,
                c.court_number, c.gor_id, g.gor_name
         FROM court_schedules cs
         JOIN courts c ON c.court_id = cs.court_id
         JOIN gor g ON g.gor_id = c.gor_id
         WHERE cs.status = 'available'
         ORDER BY cs.date ASC, cs.start_time ASC, c.court_number ASC`,
      ),
    ]);

    return res.json({
      courts: courtsRes.rows,
      usage_history: usageHistoryRes.rows,
      available_slots: availableSlotsRes.rows,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil data lapangan.');
  }
});

module.exports = router;
