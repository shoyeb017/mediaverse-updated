const { Pool } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });

const connectionString = process.env.DATABASE_URL;
const localDatabase = connectionString && /@(localhost|127\.0\.0\.1)(:|\/)/.test(connectionString);
// One small pool per warm Vercel instance; Supabase pools the database side.
const pool = new Pool({
  connectionString,
  max: 1,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  ssl: localDatabase ? false : { rejectUnauthorized: true },
});
pool.on('error', () => console.error('An idle database connection failed.'));
module.exports = pool;
