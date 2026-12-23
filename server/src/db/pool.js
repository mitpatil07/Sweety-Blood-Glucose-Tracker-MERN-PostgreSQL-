const { Pool, types } = require('pg');
const config = require('../config/env');

// Return PostgreSQL DATE columns (OID 1082) as plain 'YYYY-MM-DD' strings
// to avoid timezone shifts when JavaScript converts them to Date objects.
types.setTypeParser(1082, (value) => value);

const poolConfig = config.databaseUrl
  ? { connectionString: config.databaseUrl }
  : {
      host: config.pgHost,
      port: config.pgPort,
      user: config.pgUser,
      password: config.pgPassword,
      database: config.pgDatabase,
    };

const pool = new Pool(poolConfig);

module.exports = pool;
