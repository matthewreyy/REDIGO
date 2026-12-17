require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool } = require('./db');

const authRoutes = require('./routes/auth');
const eventsRoutes = require('./routes/events');
const courtsRoutes = require('./routes/courts');
const registrationsRoutes = require('./routes/registrations');
const paymentsRoutes = require('./routes/payments');
const rankingsRoutes = require('./routes/rankings');
const hostRequestsRoutes = require('./routes/hostRequests');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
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
app.use('/api/events', eventsRoutes);
app.use('/api/courts', courtsRoutes);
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
