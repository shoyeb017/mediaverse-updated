require('dotenv').config({ path: require('path').join(__dirname, '.env'), quiet: true });
const express = require('express');
const cors = require('cors');
const pool = require('./routes/db');
const { authenticate, allow, bindIdentity } = require('./middleware/auth');
const { asyncRoute, fail } = require('./lib/http');
const { uploadImage } = require('./lib/storage');
const app = express();
app.disable('x-powered-by');
const origins = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map(s => s.trim().replace(/\/$/, ''));
app.use(cors({ origin(origin, callback) {
  if (!origin || origins.includes(origin)) return callback(null, true);
  callback(fail(403, 'This origin is not configured in FRONTEND_URL.'));
} }));
app.use(express.json({ limit: '3mb' }));
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'mediaverse-api' }));
app.use(require('./routes/auth'));
app.use(authenticate, bindIdentity);
app.get('/auth/me', (req, res) => res.json({ user_id: req.auth.id, username: req.auth.user_name, userType: req.auth.role }));
app.post('/auth/logout', asyncRoute(async (req, res) => {
  await pool.query('DELETE FROM app_sessions WHERE token_hash = $1', [req.sessionHash]);
  res.sendStatus(204);
}));
app.post('/uploads', asyncRoute(async (req, res) => {
  const folders = { user: [], company: ['media', 'company'], admin: ['roles', 'products'] };
  if (!folders[req.auth.role]?.includes(req.body.folder)) throw fail(403, 'You cannot upload to this folder.');
  res.status(201).json(await uploadImage(req.body.image, req.body.folder, req.auth.id));
}));
app.use('/media/search', require('./routes/users/media/search'));
app.use('/media/review/add', allow('user'));
app.use('/media/review', require('./routes/users/media/review'));
app.use('/media/favorite', allow('user'));
app.use('/media/mylist', allow('user'));
app.use('/media', require('./routes/lists'));
app.use('/media', require('./routes/users/media/media'));
app.use('/user/common', allow('user'), require('./routes/users/common'));
app.use('/user/profile', allow('user'), require('./routes/users/profile'));
app.use('/user/companies', require('./routes/users/companies'));
app.use('/user/list/media', allow('user'), require('./routes/lists'));
app.use('/user/discussions', require('./routes/discussions'));
app.use('/user/music/review', allow('user'), require('./routes/users/music/review'));
app.use('/user/music', require('./routes/music'));
app.use('/company', allow('company'));
app.use('/company', require('./routes/publishing'));
app.use('/company/profile', require('./routes/company/profile'));
app.use('/company/review', require('./routes/company/review/review'));
app.use('/company/discussion', require('./routes/company/discussion'));
app.use('/company', require('./routes/company-dashboard'));
app.use('/admin', allow('admin'));
app.get('/admin/activity', asyncRoute(async (req, res) => {
  const { rows } = await pool.query(`SELECT a.*,u.name AS username,m.title FROM activity_log a
    LEFT JOIN users u USING(user_id) LEFT JOIN media m USING(media_id) ORDER BY a.created_at DESC LIMIT 500`);
  res.json(rows);
}));
app.use('/admin', require('./routes/admin/lists/stats'));
app.use('/admin/list', require('./routes/admin/list'));
app.use('/admin/profile', require('./routes/admin/profile'));
app.use(require('./routes/commerce'));
app.post('/activity', allow('user'), asyncRoute(async (req, res) => {
  const { action_type, media_id, meta_data } = req.body;
  if (typeof action_type !== 'string' || action_type.length > 80) throw fail(400, 'Invalid activity type.');
  await pool.query(`INSERT INTO activity_log(user_id,com_id,action_type,media_id,metadata)
    SELECT $1, ch.com_id, $2, $3, $4 FROM companyhasmedia ch WHERE ch.media_id = $3 LIMIT 1`,
  [req.auth.id, action_type, media_id, meta_data || {}]);
  res.sendStatus(201);
}));
app.use((req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = status < 500 ? error.message : 'The request could not be completed. Check backend configuration and logs.';
  if (error.code === '23505') { status = 409; message = 'That record or username already exists.'; }
  if (['23503', '23514', '22P02', '22007', '22008'].includes(error.code)) { status = 400; message = 'Some submitted values are invalid.'; }
  if (status >= 500) console.error('API request failed:', { path: req.path, code: error.code || error.name });
  res.status(status).json({ message });
});
if (require.main === module) app.listen(process.env.PORT || 5000, () => console.log('MediaVerse API is ready.'));
module.exports = app;
