const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const defaultPool = require('./db/pool');
const createAuthRouter = require('./routes/auth');
const createReadingsRouter = require('./routes/readings');
const createReportsRouter = require('./routes/reports');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp(options = {}) {
  const db = options.db || defaultPool;
  const getToday = options.getToday;

  const app = express();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: config.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'sweety-api' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/readings', createReadingsRouter(db, getToday));
  app.use('/api/reports', createReportsRouter(db, getToday));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
