const assert = require('node:assert/strict');
const test = require('node:test');

const { buildPoolConfig } = require('../src/config/dbConfig');

test('mengaktifkan SSL otomatis untuk DATABASE_URL remote seperti Supabase', () => {
  const url = 'postgresql://user:pass@aws-1-ap-northeast-2.pooler.supabase.com:5432/postgres';
  const config = buildPoolConfig({ DATABASE_URL: url });

  assert.equal(config.connectionString, url);
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
});

test('tidak mengaktifkan SSL untuk DATABASE_URL localhost', () => {
  const url = 'postgres://postgres:postgres@localhost:5432/paolotory_test';
  const config = buildPoolConfig({ DATABASE_URL: url });

  assert.equal(config.connectionString, url);
  assert.equal(config.ssl, undefined);
});

test('menghormati override DB_SSL dan parameter sslmode=disable', () => {
  const remoteUrl = 'postgresql://user:pass@db.example.com:5432/postgres';
  assert.equal(buildPoolConfig({ DATABASE_URL: remoteUrl, DB_SSL: 'false' }).ssl, undefined);
  assert.equal(buildPoolConfig({ DATABASE_URL: `${remoteUrl}?sslmode=disable` }).ssl, undefined);

  const localConfig = buildPoolConfig({ DB_HOST: 'localhost', DB_SSL: 'true' });
  assert.deepEqual(localConfig.ssl, { rejectUnauthorized: false });
});

test('menggunakan fallback host lokal tanpa SSL saat DATABASE_URL kosong', () => {
  const config = buildPoolConfig({ DB_NAME: 'paolotory' });

  assert.equal(config.host, 'localhost');
  assert.equal(config.port, 5432);
  assert.equal(config.database, 'paolotory');
  assert.equal(config.ssl, undefined);
});
