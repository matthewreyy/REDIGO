require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool } = require('./db');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const gorsRoutes = require('./routes/gors');
const eventsRoutes = require('./routes/events');
const courtsRoutes = require('./routes/courts');
const courtSchedulesRoutes = require('./routes/courtSchedules');
const registrationsRoutes = require('./routes/registrations');
const paymentsRoutes = require('./routes/payments');
const rankingsRoutes = require('./routes/rankings');
const hostRequestsRoutes = require('./routes/hostRequests');

const app = express();
const PORT = Number(process.env.PORT || 5000);

function buildCorsOriginConfig() {
  const raw = (process.env.CORS_ORIGIN || '').trim();
  if (!raw) {
    return true;
  }

  const allowedOrigins = raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (allowedOrigins.length === 0) {
    return true;
  }

  return (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} tidak diizinkan oleh CORS.`));
  };
}

app.use(
  cors({
    origin: buildCorsOriginConfig(),
    credentials: true,
  }),
);
app.use(express.json());

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: err.message,
    });
  }
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/gors', gorsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/courts', courtsRoutes);
app.use('/api/court-schedules', courtSchedulesRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/host-requests', hostRequestsRoutes);
app.use('/api', rankingsRoutes);

// 404 handler for unknown API routes
app.use((req, res) => {
  return res.status(404).json({
    error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// Global error fallback
app.use((err, _req, res, _next) => {
  console.error('[Unhandled Express Error]', err);
  return res.status(500).json({
    error: err?.message || 'Terjadi kesalahan internal pada server.',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`REDIGO backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
