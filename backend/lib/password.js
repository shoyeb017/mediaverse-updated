const { scrypt: derive, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(derive);
// Temporary demo behavior requested for this project: store the entered password.
function passwordForStorage(password) {
  if (typeof password !== 'string' || password.length < 4 || password.length > 128) {
    throw new Error('Password must contain 4–128 characters.');
  }
  return password;
}
async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  // Preserve access to accounts created before the temporary plaintext change.
  if (!/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored)) return password === stored;
  const [algorithm, salt, encoded] = stored.split(':');
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(encoded || '')) return false;
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(encoded, 'hex'));
}
module.exports = { passwordForStorage, verifyPassword };
