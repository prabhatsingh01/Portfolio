import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, '..', '.env'), quiet: true });

const env = process.env;
const vercel = !!env.VERCEL;
const production = vercel || env.NODE_ENV === 'production';

if (production && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}

export const config = {
  production,
  vercel,
  // Vercel rejects request bodies above 4.5 MB.
  maxUploadMb: vercel ? 4 : 8,
  port: Number(env.PORT || 5000),
  databaseUrl: env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/portfolio',
  databaseSsl: env.DATABASE_SSL === 'true' || env.DATABASE_SSL === 'no-verify',
  // Only for a host with a self-signed certificate.
  databaseSslNoVerify: env.DATABASE_SSL === 'no-verify',
  jwtSecret: env.JWT_SECRET || crypto.randomBytes(48).toString('hex'),
  adminEmail: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD || '',
  siteUrl: (env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/$/, ''),
  githubUser: env.GITHUB_USER || 'prabhatsingh01',
  githubToken: env.GITHUB_TOKEN || '',
  trustProxy: Number(env.TRUST_PROXY || (production ? 1 : 0)),
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.SMTP_FROM || env.SMTP_USER || '',
    to: env.NOTIFY_EMAIL || env.ADMIN_EMAIL || '',
  },
  cloudinaryUrl: env.CLOUDINARY_URL || '',
  uploadDir: path.join(here, '..', 'uploads'),
  clientDist: path.join(here, '..', '..', 'client', 'dist'),
  // On Vercel the build moves index.html here so that pages get their meta tags from the function.
  pageTemplate: vercel ? path.join(here, '..', 'page.html') : path.join(here, '..', '..', 'client', 'dist', 'index.html'),
};
