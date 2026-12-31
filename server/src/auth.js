import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Op } from 'sequelize';
import { Admin } from './db.js';
import { config } from './config.js';
import { HttpError, EMAIL } from './validate.js';
import { sendMail } from './mail.js';
import { background } from './background.js';

const COOKIE = 'admin_session';
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.production, path: '/api' };
// Compared against when the email is unknown so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);
// Wrong passwords for one account, from any number of addresses, before it is locked for a while.
const MAX_FAILURES = 20;
const LOCK_MS = 15 * 60 * 1000;
const RESET_MS = 30 * 60 * 1000;

export const hashPassword = (password) => bcrypt.hash(password, 12);

export function checkPassword(value) {
  const password = String(value ?? '');
  if (password.length < 10) throw new HttpError(400, 'Use a password of at least 10 characters.');
  // bcrypt ignores everything after 72 bytes.
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, 'Use a password of at most 72 characters.');
  if (new Set(password).size < 5) throw new HttpError(400, 'Use a less repetitive password.');
  return password;
}

export async function ensureAdmin() {
  if (await Admin.count()) return;
  if (!config.adminEmail || config.adminPassword.length < 10) {
    console.warn('No admin account yet. Run "npm run admin", or set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters).');
    return;
  }
  await Admin.create({ email: config.adminEmail, passwordHash: await hashPassword(config.adminPassword) });
  console.log('Admin account created from ADMIN_EMAIL / ADMIN_PASSWORD.');
}

export async function requireAdmin(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies[COOKIE] || '', config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Please sign in.');
  }
  // A database outage surfaces as a server error, not as being signed out.
  const admin = await Admin.findByPk(payload.sub);
  if (!admin || admin.tokenVersion !== payload.v) throw new HttpError(401, 'Please sign in.');
  req.admin = admin;
  next();
}

function startSession(res, admin) {
  const token = jwt.sign({ sub: String(admin.id), v: admin.tokenVersion }, config.jwtSecret, { expiresIn: '8h' });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: 8 * 3600 * 1000 });
}

// Also ends every other session and cancels any pending reset link.
const setPassword = async (admin, password) => admin.update({
  passwordHash: await hashPassword(password), tokenVersion: admin.tokenVersion + 1,
  resetHash: null, resetExpires: null, failedLogins: 0, lockedUntil: null,
});

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const emailOf = (body) => String(body?.email || '').trim().toLowerCase().slice(0, 150);
const limiter = (limit, windowMs, error, extra = {}) => rateLimit({ limit, windowMs, message: { error }, ...extra });

export const authRouter = Router();

const loginLimiter = limiter(10, 15 * 60 * 1000, 'Too many sign-in attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true });
const forgotLimiter = limiter(5, 60 * 60 * 1000, 'Too many reset requests. Try again in an hour.');
const resetLimiter = limiter(10, 60 * 60 * 1000, 'Too many attempts. Try again in an hour.');

authRouter.post('/login', loginLimiter, async (req, res) => {
  const password = String(req.body?.password || '').slice(0, 200);
  const admin = await Admin.findOne({ where: { email: emailOf(req.body) } });
  const ok = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH);
  if (admin?.lockedUntil && admin.lockedUntil > new Date()) {
    throw new HttpError(429, 'Too many sign-in attempts. Try again later or reset your password.');
  }
  if (!admin || !ok) {
    if (admin) {
      await admin.increment('failedLogins');
      await admin.reload();
      if (admin.failedLogins >= MAX_FAILURES) await admin.update({ failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) });
    }
    throw new HttpError(401, 'Incorrect email or password.');
  }
  await admin.update({ failedLogins: 0, lockedUntil: null });
  startSession(res, admin);
  res.json({ email: admin.email });
});

async function sendReset(email) {
  const admin = await Admin.findOne({ where: { email } });
  if (!admin) return;
  const token = crypto.randomBytes(32).toString('hex');
  await admin.update({ resetHash: sha256(token), resetExpires: new Date(Date.now() + RESET_MS) });
  // The address comes from configuration, never from the request, so a forged Host header cannot redirect the link.
  // The token sits after "#", which browsers do not send to servers or in referrers.
  const link = `${config.siteUrl || 'http://localhost:5173'}/admin#reset=${token}`;
  const status = await sendMail({
    to: admin.email, subject: 'Reset your admin password',
    text: `Open this link within 30 minutes to choose a new password:\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
  });
  if (status === 'sent') return;
  if (config.production) console.error('Password reset email was not sent. Check the SMTP settings.');
  else console.log(`Password reset link (email is not set up, so it is shown only here):\n${link}`);
}

authRouter.post('/forgot', forgotLimiter, (req, res) => {
  const email = emailOf(req.body);
  // Answer first and identically, so the response reveals nothing about which emails exist.
  res.json({ ok: true });
  if (EMAIL.test(email) && (!config.production || config.siteUrl)) {
    background(sendReset(email).catch((error) => console.error('Password reset failed:', error.message)));
  } else if (config.production && !config.siteUrl) {
    console.error('Set SITE_URL to enable password reset.');
  }
});

authRouter.post('/reset', resetLimiter, async (req, res) => {
  const token = String(req.body?.token || '');
  const password = checkPassword(req.body?.password);
  const admin = /^[0-9a-f]{64}$/.test(token)
    ? await Admin.findOne({ where: { resetHash: sha256(token), resetExpires: { [Op.gt]: new Date() } } })
    : null;
  if (!admin) throw new HttpError(400, 'This reset link is invalid or has expired. Request a new one.');
  await setPassword(admin, password);
  res.json({ ok: true });
});

// Signing out ends the session on the server too, so a copied cookie stops working.
authRouter.post('/logout', async (req, res) => {
  res.clearCookie(COOKIE, cookieOptions);
  try {
    const payload = jwt.verify(req.cookies[COOKIE] || '', config.jwtSecret, { algorithms: ['HS256'] });
    await Admin.increment('tokenVersion', { where: { id: payload.sub, tokenVersion: payload.v } });
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) throw error;
  }
  res.json({ ok: true });
});

authRouter.get('/me', requireAdmin, (req, res) => res.json({ email: req.admin.email }));

const confirmCurrent = async (req) => {
  if (!(await bcrypt.compare(String(req.body?.current || ''), req.admin.passwordHash))) throw new HttpError(400, 'Current password is incorrect.');
};

authRouter.post('/password', resetLimiter, requireAdmin, async (req, res) => {
  await confirmCurrent(req);
  await setPassword(req.admin, checkPassword(req.body?.next));
  startSession(res, req.admin);
  res.json({ ok: true });
});

authRouter.post('/email', resetLimiter, requireAdmin, async (req, res) => {
  await confirmCurrent(req);
  const email = emailOf(req.body);
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  await req.admin.update({ email, tokenVersion: req.admin.tokenVersion + 1, resetHash: null, resetExpires: null });
  startSession(res, req.admin);
  res.json({ email });
});
