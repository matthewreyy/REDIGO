const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// GET /api/court-schedules — list schedule slots with optional filters (gor_id, court_id, date, status)
router.get('/', async (req, res) => {
  const { gor_id, court_id, date, status } = req.query;
  const conditions = [];
  const params = [];

  if (gor_id !== undefined && String(gor_id).trim() !== '') {
    const parsedGorId = Number(gor_id);
    if (!Number.isInteger(parsedGorId) || parsedGorId <= 0) {
      return res.status(400).json({ error: 'Parameter gor_id tidak valid.' });
    }
    params.push(parsedGorId);
    conditions.push(`c.gor_id = $${params.length}`);
  }

  if (court_id !== undefined && String(court_id).trim() !== '') {
    const parsedCourtId = Number(court_id);
    if (!Number.isInteger(parsedCourtId) || parsedCourtId <= 0) {
      return res.status(400).json({ error: 'Parameter court_id tidak valid.' });
    }
    params.push(parsedCourtId);
    conditions.push(`cs.court_id = $${params.length}`);
  }

  if (typeof date === 'string' && date.trim()) {
    params.push(date.trim());
    conditions.push(`cs.date = $${params.length}::date`);
  }

  if (typeof status === 'string' && status.trim() && status !== 'all') {
    if (!['available', 'booked', 'maintenance'].includes(status.trim())) {
      return res.status(400).json({ error: 'Parameter status tidak valid.' });
    }
    params.push(status.trim());
    conditions.push(`cs.status = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT cs.schedule_id, cs.court_id, cs.event_id, cs.date,
              cs.start_time, cs.end_time, cs.status,
              c.court_number, c.gor_id,
              g.gor_name,
              e.title AS event_title, e.event_type
       FROM court_schedules cs
       JOIN courts c ON c.court_id = cs.court_id
       JOIN gor g    ON g.gor_id = c.gor_id
       LEFT JOIN events e ON e.event_id = cs.event_id
       ${whereClause}
       ORDER BY g.gor_id ASC, cs.date ASC, cs.start_time ASC, c.court_number ASC`,
      params,
    );

    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil daftar jadwal lapangan.');
  }
});

// PATCH /api/court-schedules/:id/status — (gor_manager owner or admin) update slot status
router.patch(
  '/:id/status',
  authenticate,
  requireRole('gor_manager', 'admin'),
  async (req, res) => {
    const scheduleId = Number(req.params.id);
    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      return res.status(400).json({ error: 'ID jadwal tidak valid.' });
    }

    const nextStatus = req.body?.status;
    if (!['available', 'booked', 'maintenance'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Status slot jadwal tidak valid.' });
    }

    try {
      const slotRes = await pool.query(
        `SELECT cs.schedule_id, cs.court_id, cs.event_id, cs.status,
                g.gor_id, g.manager_id
         FROM court_schedules cs
         JOIN courts c ON c.court_id = cs.court_id
         JOIN gor g    ON g.gor_id = c.gor_id
         WHERE cs.schedule_id = $1`,
        [scheduleId],
      );

      if (slotRes.rows.length === 0) {
        return res.status(404).json({ error: 'Slot jadwal tidak ditemukan.' });
      }

      const slot = slotRes.rows[0];
      const isAdmin = req.user.roles.includes('admin');
      if (!isAdmin && Number(slot.manager_id) !== req.user.user_id) {
        return res.status(403).json({
          error: 'Anda tidak memiliki akses untuk mengubah jadwal GOR ini.',
        });
      }

      // Respect CHECK (event_id IS NULL OR status = 'booked')
      if (slot.event_id !== null && nextStatus !== 'booked') {
        return res.status(400).json({
          error:
            'Slot sedang dipakai oleh event aktif. Batalkan event terlebih dahulu jika ingin membebaskan slot.',
        });
      }

      const updated = await pool.query(
        `UPDATE court_schedules
         SET status = $1
         WHERE schedule_id = $2
         RETURNING schedule_id, court_id, event_id, date, start_time, end_time, status`,
        [nextStatus, scheduleId],
      );

      return res.json({
        message: 'Status slot jadwal berhasil diperbarui.',
        schedule: updated.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal memperbarui status slot jadwal.');
    }
  },
);

module.exports = router;
