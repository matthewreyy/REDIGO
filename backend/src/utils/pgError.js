// Maps PostgreSQL RAISE EXCEPTION (P0001) and integrity constraint errors to HTTP 400
const PG_BAD_REQUEST_CODES = new Set([
  'P0001', // RAISE EXCEPTION from stored procedures & triggers
  '22P02', // invalid_text_representation
  '23502', // not_null_violation
  '23503', // foreign_key_violation
  '23505', // unique_violation
  '23514', // check_violation
]);

function handlePgError(err, res, fallbackMessage = 'Terjadi kesalahan pada server.') {
  if (err && typeof err.code === 'string' && PG_BAD_REQUEST_CODES.has(err.code)) {
    return res.status(400).json({ error: err.message });
  }

  console.error('[Backend Error]', err);
  return res.status(500).json({
    error: err?.message || fallbackMessage,
  });
}

module.exports = {
  handlePgError,
};
