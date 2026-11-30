const pool = require('../routes/db');
module.exports = { getConnection: async () => pool };
