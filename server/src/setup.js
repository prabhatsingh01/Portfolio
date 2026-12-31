// Interactive first-time setup. Passwords are typed by you and stay on this computer.
import readline from 'node:readline';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');

let muted = false;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
rl._writeToOutput = (text) => { if (!muted) rl.output.write(text); };

function ask(question, { fallback = '', secret = false } = {}) {
  return new Promise((resolve) => {
    rl.question(`${question}${fallback ? ` [${fallback}]` : ''}: `, (answer) => {
      if (secret) rl.output.write('\n');
      muted = false;
      resolve(answer.trim() || fallback);
    });
    muted = secret;
  });
}

if (fs.existsSync(envPath) && (await ask('server/.env already exists. Overwrite it? (y/N)')).toLowerCase() !== 'y') {
  console.log('Nothing changed.');
  process.exit(0);
}

const dbUser = await ask('PostgreSQL user', { fallback: 'postgres' });
const dbPassword = await ask('PostgreSQL password (hidden)', { secret: true });
const dbPort = await ask('PostgreSQL port', { fallback: '5432' });
const dbName = await ask('Database name (created if missing)', { fallback: 'portfolio' });
const email = await ask('Admin email', { fallback: 'prabhatsinghc01@gmail.com' });
let password = '';
while (password.length < 10) password = await ask('Choose an admin password, 10+ characters (hidden)', { secret: true });
rl.close();

const quote = (v) => (v.includes("'") ? `"${v}"` : `'${v}'`);
const lines = [
  `DATABASE_URL=postgres://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@localhost:${dbPort}/${encodeURIComponent(dbName)}`,
  `JWT_SECRET=${crypto.randomBytes(48).toString('hex')}`,
  `ADMIN_EMAIL=${email}`,
  `ADMIN_PASSWORD=${quote(password)}`,
  '',
  '# Email notifications (optional, see .env.example)',
  'SMTP_HOST=', 'SMTP_PORT=587', 'SMTP_USER=', 'SMTP_PASS=', `NOTIFY_EMAIL=${email}`,
  '', '# File storage (optional)', 'CLOUDINARY_URL=', '',
];
fs.writeFileSync(envPath, lines.join('\n'), { mode: 0o600 });

// If an admin already exists, apply the new password to it.
const { initDatabase, Admin, sequelize } = await import('./db.js');
const { hashPassword } = await import('./auth.js');
try {
  await initDatabase();
  const [admin, created] = await Admin.findOrCreate({ where: { email: email.toLowerCase() }, defaults: { passwordHash: await hashPassword(password) } });
  if (!created) await admin.update({ passwordHash: await hashPassword(password), tokenVersion: admin.tokenVersion + 1 });
  console.log('\nSetup complete. Start the site with:  npm run dev');
} catch (error) {
  console.error('\nSaved server/.env, but could not connect to PostgreSQL:', error.message);
  process.exitCode = 1;
}
await sequelize.close();
