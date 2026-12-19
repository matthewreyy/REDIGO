const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

// GET /api/stats — public aggregate counters for landing page (no PII)
router.get('/stats', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM users) AS total_users,
         (SELECT COUNT(*)::int FROM gor) AS total_gors,
         (SELECT COUNT(*)::int FROM courts) AS total_courts,
         (SELECT COUNT(*)::int FROM v_event_listing) AS open_events`,
    );
    return res.json(result.rows[0]);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil statistik komunitas.');
  }
});

// GET /api/rankings — v_player_rating_summary sorted by highest avg_skill
router.get('/rankings', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT user_id, name, total_ratings, avg_skill, avg_sportsmanship, suggested_level
       FROM v_player_rating_summary
       ORDER BY avg_skill DESC, avg_sportsmanship DESC, total_ratings DESC`,
    );
    return res.json(result.rows);
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil data peringkat pemain.');
  }
});

// GET /api/ratings/my — authenticated user's received ratings, given ratings, and co-participants eligible for rating
router.get('/ratings/my', authenticate, async (req, res) => {
  const userId = req.user.user_id;

  try {
    const [receivedRes, givenRes, candidatesRes] = await Promise.all([
      pool.query(
        `SELECT lr.rating_id, lr.rater_id, lr.rated_user_id, lr.event_id,
                lr.skill_score, lr.sportsmanship_score, lr.notes, lr.created_at,
                u.name AS rater_name,
                e.title AS event_title
         FROM level_ratings lr
         JOIN users u  ON u.user_id = lr.rater_id
         JOIN events e ON e.event_id = lr.event_id
         WHERE lr.rated_user_id = $1
         ORDER BY lr.created_at DESC`,
        [userId],
      ),
      pool.query(
        `SELECT lr.rating_id, lr.rater_id, lr.rated_user_id, lr.event_id,
                lr.skill_score, lr.sportsmanship_score, lr.notes, lr.created_at,
                u.name AS rated_user_name,
                e.title AS event_title
         FROM level_ratings lr
         JOIN users u  ON u.user_id = lr.rated_user_id
         JOIN events e ON e.event_id = lr.event_id
         WHERE lr.rater_id = $1
         ORDER BY lr.created_at DESC`,
        [userId],
      ),
      pool.query(
        `SELECT e.event_id, e.title AS event_title,
                COALESCE(MIN(cs.date)::text, e.created_at::text) AS event_date,
                u.user_id AS target_user_id,
                u.name AS target_user_name,
                lr.rating_id,
                lr.skill_score,
                lr.sportsmanship_score,
                lr.notes
         FROM registrations my_r
         JOIN events e ON e.event_id = my_r.event_id AND e.status = 'completed'
         JOIN registrations co_r
           ON co_r.event_id = my_r.event_id
          AND co_r.player_id <> my_r.player_id
          AND co_r.registration_status <> 'cancelled'
         JOIN users u ON u.user_id = co_r.player_id
         LEFT JOIN court_schedules cs ON cs.event_id = e.event_id
         LEFT JOIN level_ratings lr
           ON lr.rater_id = my_r.player_id
          AND lr.rated_user_id = co_r.player_id
          AND lr.event_id = e.event_id
         WHERE my_r.player_id = $1
           AND my_r.registration_status <> 'cancelled'
         GROUP BY e.event_id, e.title, e.created_at, u.user_id, u.name,
                  lr.rating_id, lr.skill_score, lr.sportsmanship_score, lr.notes
         ORDER BY COALESCE(MIN(cs.date), e.created_at::date) DESC, u.name ASC`,
        [userId],
      ),
    ]);

    return res.json({
      received: receivedRes.rows,
      given: givenRes.rows,
      candidates: candidatesRes.rows,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal mengambil data rating pemain.');
  }
});

// POST /api/ratings — (auth) CALL sp_add_rating(...)
router.post('/ratings', authenticate, async (req, res) => {
  const raterId = req.user.user_id;
  const ratedUserId = Number(req.body?.rated_user_id);
  const eventId = Number(req.body?.event_id);
  const skillScore = Number(req.body?.skill_score);
  const sportsmanshipScore = Number(req.body?.sportsmanship_score);
  const notes =
    typeof req.body?.notes === 'string' && req.body.notes.trim()
      ? req.body.notes.trim()
      : null;

  if (!Number.isInteger(ratedUserId) || !Number.isInteger(eventId)) {
    return res
      .status(400)
      .json({ error: 'rated_user_id dan event_id wajib berupa angka valid.' });
  }

  try {
    await pool.query('CALL sp_add_rating($1, $2, $3, $4, $5, $6)', [
      raterId,
      ratedUserId,
      eventId,
      skillScore,
      sportsmanshipScore,
      notes,
    ]);

    const inserted = await pool.query(
      `SELECT rating_id, rater_id, rated_user_id, event_id,
              skill_score, sportsmanship_score, notes, created_at
       FROM level_ratings
       WHERE rater_id = $1 AND rated_user_id = $2 AND event_id = $3
       LIMIT 1`,
      [raterId, ratedUserId, eventId],
    );

    return res.status(201).json({
      message: 'Rating berhasil dikirim.',
      rating: inserted.rows[0] || null,
    });
  } catch (err) {
    return handlePgError(err, res, 'Gagal menyimpan rating pemain.');
  }
});

module.exports = router;
