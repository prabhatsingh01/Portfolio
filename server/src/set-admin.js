// Creates the admin account, or resets its password, using the database in server/.env.
import readline from 'node:readline';
import { config } from './config.js';
import { initDatabase, Admin, sequelize } from './db.js';
import { hashPassword, checkPassword } from './auth.js';

let muted = false;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
rl._writeToOutput = (text) => { if (!muted) rl.output.write(text); };

const ask = (question, secret = false) => new Promise((resolve) => {
  rl.question(question, (answer) => {
    if (secret) rl.output.write('\n');
    muted = false;
    resolve(answer);
  });
  muted = secret;
});

const fallback = config.adminEmail;
const email = ((await ask(`Admin email${fallback ? ` [${fallback}]` : ''}: `)).trim() || fallback).toLowerCase();
let password = '';
while (!password) {
  const typed = await ask('New admin password, 10+ characters (hidden): ', true);
  try { password = checkPassword(typed); } catch (error) { console.log(error.message); }
}
rl.close();

await initDatabase();
const passwordHash = await hashPassword(password);
const [admin, created] = await Admin.findOrCreate({ where: { email }, defaults: { passwordHash } });
if (!created) await admin.update({ passwordHash, tokenVersion: admin.tokenVersion + 1, resetHash: null, resetExpires: null, failedLogins: 0, lockedUntil: null });
console.log(`Admin password saved for ${email}. Sign in at /admin.`);
await sequelize.close();
