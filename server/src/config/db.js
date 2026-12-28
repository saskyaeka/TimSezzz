const path = require('path');
const dotenv = require('dotenv');
const { Pool } = require('pg');
const { buildPoolConfig } = require('./dbConfig');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool(buildPoolConfig(process.env));

pool.query('SELECT NOW()')
  .then(({ rows }) => console.log('Database PostgreSQL terhubung pada:', rows[0].now))
  .catch((error) => console.error('Database PostgreSQL gagal terhubung:', error.message));

async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  query: (text, params) => pool.query(text, params),
  transaction,
  close: () => pool.end(),
};