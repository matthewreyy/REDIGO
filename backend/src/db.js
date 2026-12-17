require('dotenv').config();
const { Pool } = require('pg');

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.PGSSL === 'true'
          ? { rejectUnauthorized: false }
          : undefined,
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE || 'redigo',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err.message);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
