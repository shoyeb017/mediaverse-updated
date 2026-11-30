const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
function integer(value, name = 'ID') {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw fail(400, `${name} must be a positive integer.`);
  return number;
}
async function transaction(pool, handler) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await handler(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
const upper = (row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toUpperCase(), value]));
module.exports = { asyncRoute, fail, integer, transaction, upper };
