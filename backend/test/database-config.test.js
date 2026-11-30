const { test } = require('node:test');
const assert = require('node:assert/strict');
const { X509Certificate } = require('node:crypto');
const { Client } = require('pg');
const { databaseConfig } = require('../lib/database-config');

test('Supabase pooler trusts the published CA and keeps certificate verification enabled', () => {
  const config = databaseConfig('postgresql://postgres.example:example@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres');
  assert.equal(config.ssl.rejectUnauthorized, true);
  const ca = new X509Certificate(config.ssl.ca.at(-1));
  assert.equal(ca.ca, true);
  assert.equal(ca.fingerprint256, '80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA');
  assert.ok(new Date(ca.validTo) > new Date());
  assert.ok(config.ssl.ca.length > 1);
});

test('Supabase direct connections also receive the provider CA', () => {
  const config = databaseConfig('postgresql://postgres:example@db.example.supabase.co:5432/postgres');
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.ok(config.ssl.ca.length > 1);
});

test('URL SSL parameters cannot replace trusted CA settings or disable verification in pg', () => {
  const config = databaseConfig('postgresql://postgres.example:example@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?sslmode=no-verify&ssl=false&sslrootcert=missing-file&sslcert=missing-cert&sslkey=missing-key&application_name=mediaverse');
  const client = new Client(config);
  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  assert.ok(client.connectionParameters.ssl.ca.length > 1);
  assert.equal(new URL(config.connectionString).searchParams.get('application_name'), 'mediaverse');
});

test('other remote databases keep standard TLS verification without Supabase-specific trust', () => {
  for (const host of ['db.example.com', 'aws-1.pooler.supabase.com.example.com']) {
    const config = databaseConfig(`postgresql://postgres:example@${host}:5432/postgres?sslmode=disable`);
    assert.deepEqual(config.ssl, { rejectUnauthorized: true });
  }
});

test('only actual loopback hosts can use local non-TLS connections', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(databaseConfig(`postgresql://postgres:example@${host}:5432/postgres`).ssl, false);
  }
  assert.equal(databaseConfig('postgresql://postgres:p%40localhost@remote.example.com:5432/postgres').ssl.rejectUnauthorized, true);
});

test('invalid connection settings fail without echoing credentials', () => {
  for (const value of [undefined, '', 'not-a-url', 'https://private-password@example.com']) {
    assert.throws(() => databaseConfig(value), { message: 'Set DATABASE_URL to a valid PostgreSQL connection string.' });
  }
});
