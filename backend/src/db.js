require('dotenv').config();
const { Pool } = require('pg');

function resolveSslConfig(databaseUrl) {
  const pgssl = (process.env.PGSSL || '').trim().toLowerCase();
  if (pgssl === 'false') {
    return undefined;
  }

  const isSupabaseUrl =
    typeof databaseUrl === 'string' &&
    (databaseUrl.toLowerCase().includes('supabase.com') ||
      databaseUrl.toLowerCase().includes('supabase.co'));

  if (pgssl === 'true' || isSupabaseUrl) {
    return { rejectUnauthorized: false };
  }

  return undefined;
}

const databaseUrl = process.env.DATABASE_URL;
const poolConfig = databaseUrl
  ? {
      connectionString: databaseUrl,
      ssl: resolveSslConfig(databaseUrl),
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE || 'redigo',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      ssl: resolveSslConfig(''),
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err.message);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
