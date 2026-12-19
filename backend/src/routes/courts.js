const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

async function ensureGorAccess(user, gorId) {
  const gorRes = await pool.query(
    'SELECT gor_id, manager_id, gor_name FROM gor WHERE gor_id = $1',
    [gorId],
  );
  if (gorRes.rows.length === 0) {
    return { ok: false, status: 404, error: 'GOR tidak ditemukan.' };
  }
  const gor = gorRes.rows[0];
  const isAdmin = user.roles.includes('admin');
  if (!isAdmin && Number(gor.manager_id) !== user.user_id) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki akses untuk mengelola GOR ini.',
    };
  }
  return { ok: true, gor };
}

// GET /api/courts — courts + GOR info + v_court_usage_history + available slots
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

// POST /api/courts — (gor_manager owner or admin) add a new court
router.post(
  '/',
  authenticate,
  requireRole('gor_manager', 'admin'),
  async (req, res) => {
    const gorId = Number(req.body?.gor_id);
    const courtNumber =
      typeof req.body?.court_number === 'string'
        ? req.body.court_number.trim()
        : '';
    const floorType =
      typeof req.body?.floor_type === 'string' && req.body.floor_type.trim()
        ? req.body.floor_type.trim()
        : 'Vinyl';
    const hourlyPrice = Number(req.body?.hourly_price);

    if (!Number.isInteger(gorId) || gorId <= 0) {
      return res.status(400).json({ error: 'gor_id tidak valid.' });
    }
    if (!courtNumber) {
      return res
        .status(400)
        .json({ error: 'Nama atau nomor lapangan wajib diisi.' });
    }
    if (courtNumber.length > 10) {
      return res
        .status(400)
        .json({ error: 'Nomor lapangan maksimal 10 karakter.' });
    }
    if (!Number.isFinite(hourlyPrice) || hourlyPrice < 0) {
      return res
        .status(400)
        .json({ error: 'Tarif per jam tidak boleh negatif.' });
    }

    try {
      const access = await ensureGorAccess(req.user, gorId);
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }

      const inserted = await pool.query(
        `INSERT INTO courts (gor_id, court_number, floor_type, hourly_price)
         VALUES ($1, $2, $3, $4)
         RETURNING court_id, gor_id, court_number, floor_type, hourly_price`,
        [gorId, courtNumber, floorType, hourlyPrice],
      );

      return res.status(201).json({
        message: 'Lapangan berhasil ditambahkan.',
        court: inserted.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal menambahkan lapangan.');
    }
  },
);

// PUT /api/courts/:id — (gor_manager owner or admin) edit court
router.put(
  '/:id',
  authenticate,
  requireRole('gor_manager', 'admin'),
  async (req, res) => {
    const courtId = Number(req.params.id);
    if (!Number.isInteger(courtId) || courtId <= 0) {
      return res.status(400).json({ error: 'ID lapangan tidak valid.' });
    }

    const courtNumber =
      typeof req.body?.court_number === 'string'
        ? req.body.court_number.trim()
        : '';
    const floorType =
      typeof req.body?.floor_type === 'string' && req.body.floor_type.trim()
        ? req.body.floor_type.trim()
        : 'Vinyl';
    const hourlyPrice = Number(req.body?.hourly_price);

    if (!courtNumber) {
      return res
        .status(400)
        .json({ error: 'Nama atau nomor lapangan wajib diisi.' });
    }
    if (courtNumber.length > 10) {
      return res
        .status(400)
        .json({ error: 'Nomor lapangan maksimal 10 karakter.' });
    }
    if (!Number.isFinite(hourlyPrice) || hourlyPrice < 0) {
      return res
        .status(400)
        .json({ error: 'Tarif per jam tidak boleh negatif.' });
    }

    try {
      const existingRes = await pool.query(
        'SELECT court_id, gor_id FROM courts WHERE court_id = $1',
        [courtId],
      );
      if (existingRes.rows.length === 0) {
        return res.status(404).json({ error: 'Lapangan tidak ditemukan.' });
      }

      const access = await ensureGorAccess(
        req.user,
        Number(existingRes.rows[0].gor_id),
      );
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }

      const updated = await pool.query(
        `UPDATE courts
         SET court_number = $1,
             floor_type = $2,
             hourly_price = $3
         WHERE court_id = $4
         RETURNING court_id, gor_id, court_number, floor_type, hourly_price`,
        [courtNumber, floorType, hourlyPrice, courtId],
      );

      return res.json({
        message: 'Data lapangan berhasil diperbarui.',
        court: updated.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal memperbarui data lapangan.');
    }
  },
);

// POST /api/courts/:id/schedules — (gor_manager owner or admin) add schedule slot
router.post(
  '/:id/schedules',
  authenticate,
  requireRole('gor_manager', 'admin'),
  async (req, res) => {
    const courtId = Number(req.params.id);
    if (!Number.isInteger(courtId) || courtId <= 0) {
      return res.status(400).json({ error: 'ID lapangan tidak valid.' });
    }

    const { date, start_time, end_time } = req.body || {};
    const status = req.body?.status || 'available';

    if (!date || !start_time || !end_time) {
      return res
        .status(400)
        .json({ error: 'Tanggal, jam mulai, dan jam selesai wajib diisi.' });
    }
    if (!['available', 'maintenance', 'booked'].includes(status)) {
      return res.status(400).json({ error: 'Status slot jadwal tidak valid.' });
    }
    if (String(end_time) <= String(start_time)) {
      return res
        .status(400)
        .json({ error: 'Jam selesai harus lebih besar daripada jam mulai.' });
    }

    try {
      const courtRes = await pool.query(
        'SELECT court_id, gor_id FROM courts WHERE court_id = $1',
        [courtId],
      );
      if (courtRes.rows.length === 0) {
        return res.status(404).json({ error: 'Lapangan tidak ditemukan.' });
      }

      const access = await ensureGorAccess(
        req.user,
        Number(courtRes.rows[0].gor_id),
      );
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }

      const inserted = await pool.query(
        `INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status)
         VALUES ($1, NULL, $2::date, $3::time, $4::time, $5)
         RETURNING schedule_id, court_id, event_id, date, start_time, end_time, status`,
        [courtId, date, start_time, end_time, status],
      );

      return res.status(201).json({
        message: 'Slot jadwal berhasil ditambahkan.',
        schedule: inserted.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal menambahkan slot jadwal.');
    }
  },
);

module.exports = router;
