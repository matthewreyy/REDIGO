const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

const VALID_EVENT_STATUSES = new Set(['open', 'full', 'completed', 'cancelled']);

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

// IMPORTANT: All static GET routes (/catalog, /manage, /) MUST remain defined ABOVE dynamic GET /:id.
// GET /api/events/catalog — public event catalog with details & quotas from DB views
router.get('/catalog', async (_req, res) => {
  try {
    const [
      listingsRes,
      eventsRes,
      sparringRes,
      tournamentRes,
      quotasRes,
      schedulesRes,
    ] = await Promise.all([
      pool.query(
        `SELECT event_id, title, event_type, gor_name, city,
                event_date, start_time, end_time,
                target_skill_level, remaining_quota, fee_per_player
         FROM v_event_listing
         ORDER BY event_date ASC, start_time ASC`,
      ),
      pool.query(
        `SELECT e.event_id, e.host_id, e.gor_id, e.title, e.event_type,
                e.description, e.rules, e.max_participants,
                e.court_fee, e.shuttlecock_fee, e.other_fee,
                e.status, e.created_at,
                u.name AS host_name,
                g.gor_name, g.city,
                td.registration_fee
         FROM events e
         JOIN users u ON u.user_id = e.host_id
         JOIN gor g   ON g.gor_id = e.gor_id
         LEFT JOIN tournament_details td ON td.event_id = e.event_id
         WHERE e.status <> 'cancelled'
         ORDER BY e.created_at DESC, e.event_id DESC`,
      ),
      pool.query(
        `SELECT sparring_id, event_id, match_format, target_skill_level, rally_point_system
         FROM sparring_details`,
      ),
      pool.query(
        `SELECT tournament_id, event_id, category, bracket_type, registration_fee, prize_pool
         FROM tournament_details`,
      ),
      pool.query(
        `SELECT event_id, title, event_type, max_participants, total_registered, remaining_quota
         FROM v_event_quota`,
      ),
      pool.query(
        `SELECT schedule_id, court_id, event_id, date, start_time, end_time, status
         FROM court_schedules
         ORDER BY date ASC, start_time ASC`,
      ),
    ]);

    return res.json({
      listings: listingsRes.rows,
      events: eventsRes.rows,
      sparring_details: sparringRes.rows,
      tournament_details: tournamentRes.rows,
      quotas: quotasRes.rows,
      court_schedules: schedulesRes.rows,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil katalog event.');
  }
});

// GET /api/events/manage — (host, gor_manager, admin) full event management data from DB views
router.get(
  '/manage',
  authenticate,
  requireRole('host', 'gor_manager', 'admin'),
  async (req, res) => {
    const canViewAll =
      req.user.roles.includes('admin') || req.user.roles.includes('gor_manager');
    const hostFilterParam = canViewAll ? null : req.user.user_id;

    try {
      const [
        eventsRes,
        sparringRes,
        tournamentRes,
        quotasRes,
        costRecapsRes,
        paymentStatusesRes,
        registrationsRes,
        paymentsRes,
        schedulesRes,
      ] = await Promise.all([
        pool.query(
          `SELECT e.event_id, e.host_id, e.gor_id, e.title, e.event_type,
                  e.description, e.rules, e.max_participants,
                  e.court_fee, e.shuttlecock_fee, e.other_fee,
                  e.status, e.created_at,
                  u.name AS host_name,
                  g.gor_name, g.city,
                  td.registration_fee
           FROM events e
           JOIN users u ON u.user_id = e.host_id
           JOIN gor g   ON g.gor_id = e.gor_id
           LEFT JOIN tournament_details td ON td.event_id = e.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)
           ORDER BY e.created_at DESC, e.event_id DESC`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT sd.sparring_id, sd.event_id, sd.match_format, sd.target_skill_level, sd.rally_point_system
           FROM sparring_details sd
           JOIN events e ON e.event_id = sd.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT td.tournament_id, td.event_id, td.category, td.bracket_type, td.registration_fee, td.prize_pool
           FROM tournament_details td
           JOIN events e ON e.event_id = td.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT q.event_id, q.title, q.event_type, q.max_participants,
                  q.total_registered, q.remaining_quota
           FROM v_event_quota q
           JOIN events e ON e.event_id = q.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT cr.event_id, cr.title, cr.event_type, cr.total_cost,
                  cr.total_participants, cr.total_billed, cr.total_collected, cr.total_outstanding
           FROM v_event_cost_recap cr
           JOIN events e ON e.event_id = cr.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT ps.registration_id, ps.event_id, r.player_id, ps.title,
                  ps.player_name, ps.amount_due, ps.total_verified,
                  ps.pending_amount, ps.remaining_due, ps.payment_state,
                  r.registration_status
           FROM v_payment_status ps
           JOIN registrations r ON r.registration_id = ps.registration_id
           JOIN events e        ON e.event_id = ps.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)
           ORDER BY r.registration_date DESC`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT r.registration_id, r.event_id, r.player_id,
                  r.registration_date, r.registration_status,
                  cs.split_id, cs.amount_due, cs.created_at AS split_created_at
           FROM registrations r
           JOIN events e      ON e.event_id = r.event_id
           LEFT JOIN cost_splits cs ON cs.registration_id = r.registration_id
           WHERE ($1::int IS NULL OR e.host_id = $1)
           ORDER BY r.registration_date DESC`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT p.payment_id, p.registration_id, p.amount_paid,
                  p.payment_method, p.payment_status, p.payment_date
           FROM payments p
           JOIN registrations r ON r.registration_id = p.registration_id
           JOIN events e        ON e.event_id = r.event_id
           WHERE ($1::int IS NULL OR e.host_id = $1)
           ORDER BY p.payment_date DESC`,
          [hostFilterParam],
        ),
        pool.query(
          `SELECT schedule_id, court_id, event_id, date, start_time, end_time, status
           FROM court_schedules
           ORDER BY date ASC, start_time ASC`,
        ),
      ]);

      return res.json({
        events: eventsRes.rows,
        sparring_details: sparringRes.rows,
        tournament_details: tournamentRes.rows,
        quotas: quotasRes.rows,
        cost_recaps: costRecapsRes.rows,
        payment_statuses: paymentStatusesRes.rows,
        registrations: registrationsRes.rows,
        payments: paymentsRes.rows,
        court_schedules: schedulesRes.rows,
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal mengambil data manajemen event.');
    }
  },
);

// GET /api/events — open event listings from v_event_listing (or ?scope=all for host/gor_manager/admin)
router.get('/', async (req, res) => {
  if (req.query.scope === 'all') {
    return authenticate(req, res, () =>
      requireRole('host', 'gor_manager', 'admin')(req, res, async () => {
        const canViewAll =
          req.user.roles.includes('admin') ||
          req.user.roles.includes('gor_manager');
        const hostFilterParam = canViewAll ? null : req.user.user_id;

        try {
          const result = await pool.query(
            `SELECT e.event_id, e.host_id, e.gor_id, e.title, e.event_type,
                    e.description, e.rules, e.max_participants,
                    e.court_fee, e.shuttlecock_fee, e.other_fee,
                    e.status, e.created_at,
                    u.name AS host_name,
                    g.gor_name, g.city,
                    q.total_registered, q.remaining_quota,
                    td.registration_fee, td.category, td.bracket_type, td.prize_pool,
                    sd.match_format, sd.target_skill_level, sd.rally_point_system
             FROM events e
             JOIN users u ON u.user_id = e.host_id
             JOIN gor g   ON g.gor_id = e.gor_id
             LEFT JOIN v_event_quota q       ON q.event_id = e.event_id
             LEFT JOIN sparring_details sd   ON sd.event_id = e.event_id
             LEFT JOIN tournament_details td ON td.event_id = e.event_id
             WHERE ($1::int IS NULL OR e.host_id = $1)
             ORDER BY e.created_at DESC, e.event_id DESC`,
            [hostFilterParam],
          );
          return res.json(result.rows);
        } catch (err) {
          return handlePgError(err, res, 'Gagal mengambil seluruh daftar event.');
        }
      }),
    );
  }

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
      `SELECT e.*, u.name AS host_name,
              g.gor_name, g.address AS gor_address, g.city AS gor_city, g.phone_contact AS gor_phone
       FROM events e
       JOIN users u ON u.user_id = e.host_id
       JOIN gor g   ON g.gor_id = e.gor_id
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

    if (!title) {
      return res.status(400).json({ error: 'Judul event wajib diisi.' });
    }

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

    if (!title) {
      return res.status(400).json({ error: 'Judul event wajib diisi.' });
    }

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

// PATCH /api/events/:id/status — (event owner host or admin) update event status
router.patch(
  '/:id/status',
  authenticate,
  requireRole('host', 'admin'),
  async (req, res) => {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'ID event tidak valid.' });
    }

    const nextStatus =
      typeof req.body?.status === 'string' ? req.body.status.trim() : '';
    if (!VALID_EVENT_STATUSES.has(nextStatus)) {
      return res.status(400).json({
        error: 'Status event harus salah satu dari: open, full, completed, cancelled.',
      });
    }

    try {
      const existingRes = await pool.query(
        'SELECT event_id, host_id, status FROM events WHERE event_id = $1',
        [eventId],
      );

      if (existingRes.rows.length === 0) {
        return res.status(404).json({ error: 'Event tidak ditemukan.' });
      }

      const existing = existingRes.rows[0];
      const isAdmin = req.user.roles.includes('admin');
      if (!isAdmin && Number(existing.host_id) !== req.user.user_id) {
        return res.status(403).json({
          error: 'Hanya pembuat kegiatan atau admin yang dapat mengubah status event.',
        });
      }

      const updatedRes = await pool.query(
        `UPDATE events
         SET status = $1
         WHERE event_id = $2
         RETURNING *`,
        [nextStatus, eventId],
      );

      return res.json({
        message: 'Status event berhasil diperbarui.',
        event: updatedRes.rows[0],
      });
    } catch (err) {
      return handlePgError(err, res, 'Gagal memperbarui status event.');
    }
  },
);

module.exports = router;
