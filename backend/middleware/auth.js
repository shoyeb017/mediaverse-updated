const { createHash, randomBytes } = require('node:crypto');
const pool = require('../routes/db');
const { asyncRoute, fail } = require('../lib/http');
const digest = (token) => createHash('sha256').update(token).digest('hex');
async function createSession(client, account) {
  const token = randomBytes(32).toString('hex');
  await client.query('DELETE FROM app_sessions WHERE expires_at < NOW()');
  await client.query(`INSERT INTO app_sessions(token_hash, login_id, expires_at)
    VALUES ($1, $2, NOW() + INTERVAL '7 days')`, [digest(token), account.login_id]);
  return token;
}
const authenticate = asyncRoute(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /i, '');
  if (!/^[a-f0-9]{64}$/.test(token)) throw fail(401, 'Please sign in to continue.');
  const result = await pool.query(`SELECT l.login_id, l.id, LOWER(l.role) AS role, l.user_name
    FROM app_sessions s JOIN login l USING(login_id)
    WHERE s.token_hash = $1 AND s.expires_at > NOW()`, [digest(token)]);
  if (!result.rows[0]) throw fail(401, 'Your session has expired. Please sign in again.');
  req.auth = result.rows[0];
  req.sessionHash = digest(token);
  next();
});
const allow = (...roles) => (req, res, next) => roles.includes(req.auth.role)
  ? next() : next(fail(403, 'This account cannot perform that action.'));

// Legacy route payloads keep their shape, but identity always comes from the session.
function bindIdentity(req, res, next) {
  req.body ||= {};
  if (req.auth.role === 'user' || req.auth.role === 'admin') req.body.user_id = req.auth.id;
  if (req.auth.role === 'company') {
    if (req.path.startsWith('/company/') || req.path === '/company') {
      req.body.com_id = req.auth.id;
      req.body.userid = req.auth.id;
      if (req.path.startsWith('/company/review')) req.body.id = req.auth.id;
    }
  }
  next();
}
module.exports = { authenticate, allow, bindIdentity, createSession, digest };
