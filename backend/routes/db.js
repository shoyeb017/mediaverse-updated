const { Pool } = require('pg');
const { databaseConfig } = require('../lib/database-config');
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });

// One small pool per warm Vercel instance; Supabase pools the database side.
const pool = new Pool(databaseConfig(process.env.DATABASE_URL));
pool.on('error', () => console.error('An idle database connection failed.'));
module.exports = pool;
