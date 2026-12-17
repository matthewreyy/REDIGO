const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { handlePgError } = require('../utils/pgError');

const router = express.Router();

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
