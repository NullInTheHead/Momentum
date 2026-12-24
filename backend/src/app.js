const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const { configuration } = require('./config');
const { prisma, readiness } = require('./config/database');
const { HttpError } = require('./utils/errors');
const { errorHandler } = require('./middleware/errorHandler');
const { sessions } = require('./middleware/auth');
const { localClock } = require('./middleware/validation');
const authRoutes = require('./api/auth/routes');
const habitRoutes = require('./api/habits/routes');
const logRoutes = require('./api/logs/routes');
const userRoutes = require('./api/user/routes');
const friendRoutes = require('./api/friends/routes');
const sharedRoutes = require('./api/shared/routes');

function createApp(db = prisma, config = configuration()) {
  const app = express();
  const session = sessions(db, config);
  const configured = Buffer.byteLength(config.secret.trim()) >= 32;
  if (!configured) console.error('JWT_SECRET must be at least 32 bytes.');
  if (config.proxyHops) app.set('trust proxy', config.proxyHops);
  app.use(helmet(), compression(), cookieParser());
  app.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    const origin = req.get('Origin');
    if (origin && !config.origins.has(origin)) throw new HttpError(403, 'Origin not allowed.');
    next();
  });
  app.use(
    cors({
      origin: [...config.origins],
      credentials: true,
      allowedHeaders: ['Content-Type', 'X-Momentum', 'X-Time-Zone'],
    }),
  );
  app.get('/live', (_req, res) => res.json({ status: 'alive' }));

  let check;
  app.get(['/health', '/ready', '/api/health'], async (_req, res) => {
    // Concurrent probes share a bounded check. Never cache a positive health response.
    check ??= readiness(db).finally(() => {
      check = null;
    });
    const database = await check;
    const ready = database && configured;
    res
      .status(ready ? 200 : 503)
      .json({
        success: ready,
        status: ready ? 'ready' : 'unavailable',
        database: database ? 'ready' : 'unavailable',
      });
  });

  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 240,
      legacyHeaders: false,
      standardHeaders: 'draft-7',
      message: { success: false, error: 'Please wait a minute and try again.' },
    }),
  );
  app.use((req, _res, next) => {
    if (!configured) throw new HttpError(503, 'The service is not configured yet.');
    // Ordinary cross-site HTML forms cannot send this header. Browsers require
    // a successful CORS preflight for it, including for multipart uploads.
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-Momentum') !== '1')
      throw new HttpError(403, 'Missing request header.');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.use(['/auth', '/api/auth'], authRoutes(db, session));
  app.use('/api', session.authenticate, localClock);
  app.use('/api/habits', habitRoutes(db), logRoutes(db));
  app.use('/api/user', userRoutes(db, session));
  app.use('/api/friends', friendRoutes(db));
  app.use('/api/shared', sharedRoutes(db));
  app.use((_req, _res) => {
    throw new HttpError(404, 'Unknown endpoint.');
  });
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
