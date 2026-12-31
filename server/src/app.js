import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { initDatabase, sequelize } from './db.js';
import { authRouter, ensureAdmin } from './auth.js';
import { publicRouter, adminRouter } from './api.js';
import { readUpload } from './uploads.js';
import { seed } from './seed.js';
import { robots, sitemap, page } from './seo.js';
import { HttpError } from './validate.js';

// Connects and prepares the database once. A failure is not remembered, so the next call tries again.
let ready;
export function init() {
  ready ||= (async () => {
    await initDatabase();
    await seed();
    await ensureAdmin();
  })().catch((error) => { ready = undefined; throw error; });
  return ready;
}

const app = express();
app.set('trust proxy', config.trustProxy);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'img-src': ["'self'", 'data:', 'https:'],
      'style-src': ["'self'", "'unsafe-inline'"],
      'font-src': ["'self'"],
      'frame-src': ["'self'"],
      'upgrade-insecure-requests': config.production ? [] : null,
    },
  },
}));
app.use(compression());
app.get('/api/health', async (req, res) => {
  try {
    await sequelize.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});
// Limits how fast any one address can call the API.
app.use('/api', rateLimit({ windowMs: 5 * 60 * 1000, limit: 600, message: { error: 'Too many requests. Please slow down.' } }));
app.use(express.json({ limit: '1mb' }));
// Requests that arrive while the database is still connecting wait here.
app.use(async (req, res, next) => {
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(resolve, 20000, false); });
  const ok = await Promise.race([init().then(() => true, (error) => { console.error('Database not ready:', error.message); return false; }), timeout]);
  clearTimeout(timer);
  if (ok) return next();
  res.status(503).set('Retry-After', '10').json({ error: 'The website is starting. Please try again in a moment.' });
});
app.use(cookieParser());

// Cross-site pages cannot add this header without a CORS preflight, which is never granted.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'portfolio') {
    return next(new HttpError(403, 'Request blocked.'));
  }
  next();
});

app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);
app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found.')));

app.get('/uploads/:name', async (req, res) => {
  const file = await readUpload(req.params.name);
  if (!file) throw new HttpError(404, 'Not found.');
  // File names are never reused, so browsers and the CDN may keep them for a year.
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type(file.type).send(file.data);
});
app.get('/robots.txt', robots);
app.get('/sitemap.xml', sitemap);
// Built files carry a hash in their name, so they never change.
app.use('/assets', express.static(path.join(config.clientDist, 'assets'), { maxAge: '1y', immutable: true }));
app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
app.get(/.*/, page);

app.use((error, req, res, next) => {
  const status = error.status || (error.name === 'MulterError' ? 400 : 500);
  if (status >= 500 && !(error instanceof HttpError)) console.error(error);
  const message = error.code === 'LIMIT_FILE_SIZE' ? `Files must be ${config.maxUploadMb} MB or smaller.`
    : status === 500 ? 'Something went wrong on the server.'
    : status === 404 && !(error instanceof HttpError) ? 'Not found.' : error.message;
  if (res.headersSent) return next(error);
  res.status(status).json({ error: message });
});

export default app;
