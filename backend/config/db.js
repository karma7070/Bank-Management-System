/**
 * config/db.js
 * PostgreSQL connection pool using the 'pg' library
 * Reads credentials from .env via dotenv
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host:     process.env.DB_HOST     || 'ep-shy-cloud-ap2f32o5-pooler.c-7.us-east-1.aws.neon.tech',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'bank_db',
  user:     process.env.DB_USER     || 'bank_owner',
  password: process.env.DB_PASSWORD || 'npg_fjaFstLKD5U2',
  ssl: process.env.DB_SSL === 'false',
  // Keep connections alive
  max:              10,   // max connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ PostgreSQL connection failed:', err.message);
    console.error('   Check your .env DB_* variables and ensure pgAdmin/PostgreSQL is running.');
  } else {
    console.log('✅ PostgreSQL connected successfully');
    release();
  }
});

module.exports = pool;
