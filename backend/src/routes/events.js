const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

async function resolveOrCreateScheduleId(client, body) {
  if (body.schedule_id !== undefined && body.schedule_id !== null) {
    return Number(body.schedule_id);
  }

  const courtId = Number(body.court_id);
  const { date, start_time, end_time } = body;

  if (!courtId || !date || !start_time || !end_time) {
    const err = new Error(
      'schedule_id atau kombinasi court_id, date, start_time, dan end_time wajib diisi.',
    );
    err.code = 'P0001';
    throw err;
  }

  const existing = await client.query(
    `SELECT schedule_id
     FROM court_schedules
     WHERE court_id = $1
       AND date = $2
       AND start_time = $3::time
       AND end_time = $4::time
       AND status = 'available'
     LIMIT 1`,
    [courtId, date, start_time, end_time],
  );

  if (existing.rows.length > 0) {
    return Number(existing.rows[0].schedule_id);
  }

  const inserted = await client.query(
    `INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status)
     VALUES ($1, NULL, $2, $3::time, $4::time, 'available')
     RETURNING schedule_id`,
    [courtId, date, start_time, end_time],
  );
  return Number(inserted.rows[0].schedule_id);
}

// GET /api/events — open event listings from v_event_listing with optional filters
router.get('/', async (req, res) => {
  const { event_type, skill_level, search } = req.query;
  const conditions = [];
  const params = [];

  if (typeof event_type === 'string' && event_type.trim() && event_type !== 'all') {
    params.push(event_type.trim());
    conditions.push(`event_type = $${params.length}`);
  }

  if (
    typeof skill_level === 'string' &&
    skill_level.trim() &&
    skill_level !== 'all'
  ) {
    params.push(skill_level.trim());
    conditions.push(`target_skill_level = $${params.length}`);
  }

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(title) LIKE $${params.length} OR LOWER(gor_name) LIKE $${params.length} OR LOWER(city) LIKE $${params.length})`,
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT event_id, title, event_type, gor_name, city,
              event_date, start_time, end_time,
              target_skill_level, remaining_quota, fee_per_player
       FROM v_event_listing
       ${whereClause}
       ORDER BY event_date ASC, start_time ASC`,
      params,
    );
    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil daftar event.');
  }
});

// GET /api/events/:id — full event details + sparring/tournament + schedules + quota
router.get('/:id', async (req, res) => {
  const eventId = Number(req.params.id);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return res.status(400).json({ error: 'ID event tidak valid.' });
  }

  try {
    const eventResult = await pool.query(
      `SELECT e.*, g.gor_name, g.address AS gor_address, g.city AS gor_city, g.phone_contact AS gor_phone
       FROM events e
       JOIN gor g ON g.gor_id = e.gor_id
       WHERE e.event_id = $1`,
      [eventId],
    );

    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event tidak ditemukan.' });
    }

    const event = eventResult.rows[0];

    const [sparringRes, tournamentRes, schedulesRes, quotaRes] =
      await Promise.all([
        pool.query('SELECT * FROM sparring_details WHERE event_id = $1', [
          eventId,
        ]),
        pool.query('SELECT * FROM tournament_details WHERE event_id = $1', [
          eventId,
        ]),
        pool.query(
          `SELECT cs.*, c.court_number, c.floor_type, c.hourly_price
           FROM court_schedules cs
           JOIN courts c ON c.court_id = cs.court_id
           WHERE cs.event_id = $1
           ORDER BY cs.date ASC, cs.start_time ASC`,
          [eventId],
        ),
        pool.query('SELECT * FROM v_event_quota WHERE event_id = $1', [
          eventId,
        ]),
      ]);

    const tournamentDetail = tournamentRes.rows[0] || null;
    const sparringDetail = sparringRes.rows[0] || null;

    return res.json({
      event: {
        ...event,
        registration_fee: tournamentDetail
          ? Number(tournamentDetail.registration_fee)
          : undefined,
      },
      sparring_details: sparringDetail,
      tournament_details: tournamentDetail,
      schedules: schedulesRes.rows,
      quota: quotaRes.rows[0] || null,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil detail event.');
  }
});

// POST /api/events/sparring — (host/admin) CALL sp_create_sparring_event(...)
router.post(
  '/sparring',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const body = req.body || {};
    const hostId = req.user.user_id;
    const gorId = Number(body.gor_id);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : 'Sparring komunitas badminton';
    const rules =
      typeof body.rules === 'string' && body.rules.trim()
        ? body.rules.trim()
        : null;
    const maxParticipants = Number(body.max_participants);
    const matchFormat = body.match_format || 'Ganda Campuran';
    const targetLevel = body.target_skill_level || 'All Level';
    const rallyPoint = Number(body.rally_point_system || 21);
    const courtFee = Number(body.court_fee || 0);
    const shuttlecockFee = Number(body.shuttlecock_fee || 0);
    const otherFee = Number(body.other_fee || 0);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const scheduleId = await resolveOrCreateScheduleId(client, body);

      await client.query(
        'CALL sp_create_sparring_event($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)',
        [
          hostId,
          gorId,
          scheduleId,
          title,
          description,
          rules,
          maxParticipants,
          matchFormat,
          targetLevel,
          rallyPoint,
          courtFee,
          shuttlecockFee,
          otherFee,
        ],
      );

      const createdRes = await client.query(
        `SELECT e.*
         FROM events e
         JOIN court_schedules cs ON cs.event_id = e.event_id
         WHERE cs.schedule_id = $1
         LIMIT 1`,
        [scheduleId],
      );

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Event sparring berhasil dibuat.',
        event: createdRes.rows[0] || null,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return handlePgError(err, res, 'Gagal membuat event sparring.');
    } finally {
      client.release();
    }
  },
);

// POST /api/events/tournament — (host/admin) CALL sp_create_tournament_event(...)
router.post(
  '/tournament',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const body = req.body || {};
    const hostId = req.user.user_id;
    const gorId = Number(body.gor_id);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : 'Turnamen badminton komunitas';
    const rules =
      typeof body.rules === 'string' && body.rules.trim()
        ? body.rules.trim()
        : null;
    const maxParticipants = Number(body.max_participants);
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim()
        : 'Terbuka';
    const bracketType = body.bracket_type || 'single_elimination';
    const registrationFee = Number(body.registration_fee || 0);
    const prizePool =
      body.prize_pool !== undefined &&
      body.prize_pool !== null &&
      body.prize_pool !== ''
        ? Number(body.prize_pool)
        : null;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const scheduleId = await resolveOrCreateScheduleId(client, body);

      await client.query(
        'CALL sp_create_tournament_event($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
        [
          hostId,
          gorId,
          scheduleId,
          title,
          description,
          rules,
          maxParticipants,
          category,
          bracketType,
          registrationFee,
          prizePool,
        ],
      );

      const createdRes = await client.query(
        `SELECT e.*, td.registration_fee, td.category, td.bracket_type, td.prize_pool
         FROM events e
         JOIN court_schedules cs ON cs.event_id = e.event_id
         LEFT JOIN tournament_details td ON td.event_id = e.event_id
         WHERE cs.schedule_id = $1
         LIMIT 1`,
        [scheduleId],
      );

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Event turnamen berhasil dibuat.',
        event: createdRes.rows[0] || null,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return handlePgError(err, res, 'Gagal membuat event turnamen.');
    } finally {
      client.release();
    }
  },
);

// PUT /api/events/:id — (host/admin) CALL sp_update_event(...)
router.put(
  '/:id',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'ID event tidak valid.' });
    }

    const { title, description, rules } = req.body || {};

    try {
      await pool.query('CALL sp_update_event($1, $2, $3, $4, $5)', [
        req.user.user_id,
        eventId,
        title,
        description,
        rules ?? null,
      ]);

      const updatedRes = await pool.query(
        'SELECT * FROM events WHERE event_id = $1',
        [eventId],
      );

      return res.json({
        message: 'Event berhasil diperbarui.',
        event: updatedRes.rows[0] || null,
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal memperbarui event.');
    }
  },
);

module.exports = router;
