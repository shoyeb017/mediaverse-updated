const express = require('express');
const pool = require('./db');
const { asyncRoute, fail, transaction } = require('../lib/http');
const { passwordForStorage, verifyPassword } = require('../lib/password');
const { createSession } = require('../middleware/auth');
const { uploadImage, removeImage } = require('../lib/storage');
const router = express.Router();
const roles = { user: ['users', 'user_id'], company: ['company', 'com_id'], admin: ['admin', 'admin_id'] };

function credentials(body) {
  const username = String(body.username || '').trim();
  const password = body.password;
  if (!/^[a-zA-Z0-9_]{3,40}$/.test(username)) throw fail(400, 'Username must contain 3–40 letters, numbers, or underscores.');
  if (typeof password !== 'string' || password.length < 4 || password.length > 128) throw fail(400, 'Password must contain 4–128 characters.');
  return { username, password };
}

router.post('/login/:role', asyncRoute(async (req, res) => {
  const role = req.params.role;
  if (!roles[role]) throw fail(400, 'Unknown account type.');
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128) throw fail(400, 'Enter your username and password.');
  const { rows } = await pool.query('SELECT * FROM login WHERE LOWER(user_name) = LOWER($1) AND role = $2', [username.trim(), role.toUpperCase()]);
  const account = rows[0];
  if (!account || !await verifyPassword(password, account.password)) throw fail(401, 'Invalid credentials.');
  if (account.password !== password) {
    await pool.query('UPDATE login SET password = $1 WHERE login_id = $2 AND password = $3', [password, account.login_id, account.password]);
  }
  const token = await createSession(pool, account);
  res.json({ user_id: account.id, username: account.user_name, userType: role, token });
}));

router.post('/registration/:role/check-username', asyncRoute(async (req, res) => {
  const config = roles[req.params.role];
  if (!config || req.params.role === 'admin') throw fail(400, 'Unknown account type.');
  const { rows } = await pool.query(`SELECT 1 FROM ${config[0]} WHERE LOWER(user_name) = LOWER($1)`, [String(req.body.username || '').trim()]);
  res.status(rows.length ? 409 : 200).json({ available: !rows.length });
}));

router.post('/registration/:role', asyncRoute(async (req, res) => {
  const role = req.params.role;
  if (!['user', 'company'].includes(role)) throw fail(400, 'Choose a user or company account.');
  const { username, password } = credentials(req.body);
  const { name, email, dob, city, street, house, phone, genres, description, image } = req.body;
  if (typeof name !== 'string' || !name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw fail(400, 'A name and valid email are required.');
  if (role === 'user' && (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '') || !Number.isFinite(Date.parse(dob)) || !Array.isArray(genres))) throw fail(400, 'Enter your date of birth and preferred genres.');
  const storedPassword = passwordForStorage(password);
  let uploaded;
  try {
    const id = await transaction(pool, async (client) => {
      let result;
      if (role === 'company') {
        result = await client.query('INSERT INTO company(user_name,name,email,description) VALUES ($1,$2,$3,$4) RETURNING com_id AS id', [username, name.trim(), email, description || '']);
      } else {
        result = await client.query(`INSERT INTO users(user_name,name,dob,email,city,street,house,phone)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING user_id AS id`, [username, name.trim(), dob, email, city || '', street || '', house || '', phone || '']);
      }
      const id = result.rows[0].id;
      if (role === 'company' && image) {
        uploaded = await uploadImage(image, 'company', id);
        await client.query('UPDATE company SET img = $1 WHERE com_id = $2', [uploaded.url, id]);
      }
      await client.query('INSERT INTO login(user_name,password,role,id) VALUES ($1,$2,$3,$4)', [username, storedPassword, role.toUpperCase(), id]);
      if (role === 'user') await client.query('INSERT INTO preferredgenre(user_id,genres) VALUES ($1,$2)', [id, genres.map(g => String(g).trim().toUpperCase()).join(',')]);
      return id;
    });
    res.status(201).json({ message: 'Account created. You can now sign in.', userId: id });
  } catch (error) {
    if (uploaded) await removeImage(uploaded.path).catch(() => {});
    throw error;
  }
}));
module.exports = router;
