const fs = require('node:fs');
const path = require('node:path');
const { rootCertificates } = require('node:tls');

// The same public root CA distributed by Supabase Studio's Download certificate action.
const supabaseCa = fs.readFileSync(path.join(__dirname, '../certs/supabase-prod-ca-2021.crt'), 'utf8');

function databaseConfig(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) throw new Error();
  } catch {
    throw new Error('Set DATABASE_URL to a valid PostgreSQL connection string.');
  }

  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const supabase = url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.pooler.supabase.com');
  // pg replaces the entire ssl object when these URL options are present.
  // Application TLS settings must retain CA and hostname verification.
  for (const parameter of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
    url.searchParams.delete(parameter);
  }

  return {
    connectionString: url.toString(),
    max: 1,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: local ? false : {
      rejectUnauthorized: true,
      ...(supabase ? { ca: [...rootCertificates, supabaseCa] } : {}),
    },
  };
}

module.exports = { databaseConfig };
