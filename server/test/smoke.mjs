// End-to-end API check against a throwaway database. Never point this at your real one.
//   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/portfolio_test npm test
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const { SMTPServer } = require('smtp-server');
const pg = require('pg');

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl || !/test/i.test(new URL(databaseUrl).pathname)) {
  console.error('Set TEST_DATABASE_URL to a database whose name contains "test". Its tables are erased.');
  process.exit(1);
}

const mail = [];
const smtp = new SMTPServer({
  authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'],
  onData(stream, session, done) { let raw = ''; stream.on('data', (c) => (raw += c)); stream.on('end', () => { mail.push(raw); done(); }); },
});
await new Promise((r) => smtp.listen(2525, '127.0.0.1', r));

const wipe = async () => {
  const client = new pg.Client({ connectionString: databaseUrl });
  try { await client.connect(); } catch { return; }
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.end();
};
await wipe();

const PORT = 5099;
const base = `http://127.0.0.1:${PORT}`;
const email = 'admin@example.test';
const password = 'smoke-test-password';
const server = spawn(process.execPath, ['src/index.js'], {
  cwd: root, stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PORT, DATABASE_URL: databaseUrl, JWT_SECRET: 'x'.repeat(48), ADMIN_EMAIL: email, ADMIN_PASSWORD: password,
    DATABASE_SSL: process.env.TEST_DATABASE_SSL || 'false', SMTP_HOST: '127.0.0.1', SMTP_PORT: '2525', SMTP_USER: '', NOTIFY_EMAIL: email, NODE_ENV: 'test', TRUST_PROXY: '1', SITE_URL: 'http://site.example.test' },
});

let cookie = '';
async function call(url, { method = 'GET', body, headers = {}, raw } = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(base + url, {
    method, redirect: 'manual',
    headers: { 'X-Requested-With': 'portfolio', Cookie: cookie, ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body && (isForm ? body : JSON.stringify(body)),
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const text = await res.text();
  let data = text;
  if (!raw) try { data = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, data, headers: res.headers };
}

const uploaded = [];
const upload = async (bytes, name) => {
  const form = new FormData();
  form.append('file', new Blob([bytes]), name);
  const res = await call('/api/admin/upload', { method: 'POST', body: form });
  if (res.data.url) uploaded.push(res.data.url);
  return res;
};

let passed = 0;
const test = async (name, fn) => { await fn(); passed += 1; console.log('ok -', name); };

try {
  for (let i = 0; i < 80; i += 1) {
    try { if ((await fetch(`${base}/robots.txt`)).ok) break; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }

  await test('public content is seeded and hides unpublished items', async () => {
    const { data } = await call('/api/site');
    assert.equal(data.settings.hero.name, 'Prabhat Singh Chauhan');
    assert.ok(data.projects.length >= 6);
    assert.equal(data.experience.length, 0);
    assert.ok(!data.skills.some((s) => s.name === 'MySQL'));
  });

  await test('admin API rejects anonymous and cross-site requests', async () => {
    assert.equal((await call('/api/admin/stats')).status, 401);
    assert.equal((await call('/api/admin/content/projects', { method: 'POST', body: { title: 'x' } })).status, 401);
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST' });
    assert.equal(res.status, 403);
  });

  await test('login works and sets an HttpOnly cookie', async () => {
    assert.equal((await call('/api/auth/login', { method: 'POST', body: { email, password: 'wrong' } })).status, 401);
    const res = await call('/api/auth/login', { method: 'POST', body: { email, password } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('set-cookie'), /HttpOnly/);
    assert.equal((await call('/api/auth/me')).data.email, email);
  });

  await test('create, update, reorder and delete for every content type', async () => {
    const { data: schema } = await call('/api/admin/schema');
    for (const [name, def] of Object.entries(schema.resources)) {
      const body = Object.fromEntries(def.fields.filter((f) => f.required).map((f) => [f.name, `Test ${f.name}`]));
      body[def.titleField] = `Test ${name}`;
      const created = await call(`/api/admin/content/${name}`, { method: 'POST', body });
      assert.equal(created.status, 201, `${name} create: ${JSON.stringify(created.data)}`);
      const updated = await call(`/api/admin/content/${name}/${created.data.id}`, { method: 'PUT', body: { [def.titleField]: `Changed ${name}` } });
      assert.equal(updated.data[def.titleField], `Changed ${name}`);
      assert.equal((await call(`/api/admin/content/${name}/reorder`, { method: 'PUT', body: { ids: [created.data.id] } })).status, 200);
      assert.equal((await call(`/api/admin/content/${name}/${created.data.id}`, { method: 'DELETE' })).status, 200);
      assert.equal((await call(`/api/admin/content/${name}/${created.data.id}`, { method: 'DELETE' })).status, 404);
    }
  });

  await test('unsafe links and missing required fields are refused', async () => {
    assert.equal((await call('/api/admin/content/projects', { method: 'POST', body: { title: 'x', liveUrl: 'javascript:alert(1)' } })).status, 400);
    assert.equal((await call('/api/admin/content/skills', { method: 'POST', body: { name: '' } })).status, 400);
  });

  await test('settings changes appear on the public site immediately', async () => {
    const { data: footer } = await call('/api/admin/settings/footer');
    await call('/api/admin/settings/footer', { method: 'PUT', body: { ...footer, text: 'Updated footer' } });
    assert.equal((await call('/api/site')).data.settings.footer.text, 'Updated footer');
  });

  await test('image and PDF uploads work, disguised files are refused', async () => {
    const sharp = require('sharp');
    const png = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#2563eb' } }).png().toBuffer();
    const image = await upload(png, 'photo.png');
    assert.equal(image.status, 201);
    assert.match(image.data.url, /\.webp$/);
    const served = Buffer.from(await (await fetch(base + image.data.url)).arrayBuffer());
    assert.equal((await sharp(served).metadata()).width, 1600);
    assert.ok(!fs.existsSync(path.join(root, 'uploads', path.basename(image.data.url))), 'uploads live in the database, not on disk');
    assert.equal((await fetch(`${base}/uploads/missing.webp`)).status, 404);
    const pdf = await upload(Buffer.from('%PDF-1.4\n%test resume\n%%EOF'), 'cv.pdf');
    assert.equal(pdf.status, 201);
    assert.equal((await upload(Buffer.from('<script>alert(1)</script>'), 'evil.png')).status, 400);
    assert.equal((await upload(Buffer.alloc(9 * 1024 * 1024), 'big.pdf')).status, 400);
    await call('/api/admin/settings/resume', { method: 'PUT', body: { file: pdf.data.url } });
    const download = await call('/api/resume/download', { raw: true });
    assert.equal(download.status, 200);
    assert.match(download.headers.get('content-disposition'), /prabhat-singh-chauhan-resume\.pdf/);
  });

  await test('contact form stores the message and emails the admin', async () => {
    const message = { name: 'Visitor', email: 'visitor@example.test', subject: 'Hello\r\nBcc: x@example.test', message: 'A test enquiry', elapsed: 9000 };
    assert.equal((await call('/api/contact', { method: 'POST', body: message })).status, 201);
    assert.equal((await call('/api/contact', { method: 'POST', body: { ...message, email: 'nope' } })).status, 400);
    assert.equal((await call('/api/contact', { method: 'POST', body: { ...message, company: 'bot' } })).status, 201);
    for (let i = 0; i < 40 && !mail.length; i += 1) await new Promise((r) => setTimeout(r, 100));
    assert.equal(mail.length, 1);
    assert.doesNotMatch(mail[0], /^Bcc:/m);
    const { data } = await call('/api/admin/messages');
    assert.equal(data.length, 1, 'honeypot submission must not be stored');
    assert.equal(data[0].emailStatus, 'sent');
    const patched = await call(`/api/admin/messages/${data[0].id}`, { method: 'PATCH', body: { read: true, replyStatus: 'replied' } });
    assert.equal(patched.data.replyStatus, 'replied');
    assert.equal((await call('/api/admin/stats')).data.messages, 1);
    assert.equal((await call(`/api/admin/messages/${data[0].id}`, { method: 'DELETE' })).status, 200);
  });

  await test('contact form is rate limited', async () => {
    let status;
    for (let i = 0; i < 6; i += 1) status = (await call('/api/contact', { method: 'POST', body: {} })).status;
    assert.equal(status, 429);
  });

  await test('GitHub sync, selection and import', async () => {
    const sync = await call('/api/admin/github/refresh', { method: 'POST' });
    if (sync.status !== 200) return console.log('   (skipped: GitHub unavailable -', sync.data.error, ')');
    const { data: repos } = await call('/api/admin/github');
    assert.ok(repos.length > 0);
    assert.equal((await call('/api/site')).data.repos.length, 0, 'nothing is published automatically');
    await call(`/api/admin/github/${repos[0].id}`, { method: 'PATCH', body: { selected: true } });
    await call('/api/admin/github/refresh', { method: 'POST' });
    assert.equal((await call('/api/site')).data.repos.length, 1, 'refresh keeps the selection');
    const imported = await call(`/api/admin/github/${repos[0].id}/import`, { method: 'POST' });
    assert.equal(imported.data.published, false);
  });

  await test('wording is editable and empty values fall back', async () => {
    const { data: text } = await call('/api/admin/settings/text');
    await call('/api/admin/settings/text', { method: 'PUT', body: { ...text, hireMe: 'Work with me', greeting: '' } });
    const { data } = await call('/api/site');
    assert.equal(data.settings.text.hireMe, 'Work with me');
    assert.equal(data.settings.text.greeting, text.greeting);
    assert.equal((await call('/api/health')).data.ok, true);
  });

  await test('signing out ends the session on the server', async () => {
    const stolen = cookie;
    await call('/api/auth/logout', { method: 'POST' });
    cookie = stolen;
    assert.equal((await call('/api/auth/me')).status, 401);
    assert.equal((await call('/api/auth/login', { method: 'POST', body: { email, password } })).status, 200);
  });

  await test('changing the password ends old sessions', async () => {
    const old = cookie;
    assert.equal((await call('/api/auth/password', { method: 'POST', body: { current: password, next: `${password}-2` } })).status, 200);
    cookie = old;
    assert.equal((await call('/api/auth/me')).status, 401);
  });

  const recovered = `${password}-recovered`;
  await test('forgot password emails a single-use reset link', async () => {
    mail.length = 0;
    const unknown = await call('/api/auth/forgot', { method: 'POST', body: { email: 'nobody@example.test' } });
    const known = await call('/api/auth/forgot', { method: 'POST', body: { email }, headers: { Host: 'evil.example' } });
    assert.deepEqual(unknown.data, known.data);
    for (let i = 0; i < 50 && !mail.length; i += 1) await new Promise((r) => setTimeout(r, 100));
    assert.equal(mail.length, 1);
    const body = mail[0].replace(/=\r?\n/g, '').replace(/=3D/g, '=');
    assert.match(body, /http:\/\/site\.example\.test\/admin#reset=/);
    const token = /#reset=([0-9a-f]{64})/.exec(body)[1];
    assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token, password: 'short' } })).status, 400);
    assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token, password: recovered } })).status, 200);
    assert.equal((await call('/api/auth/reset', { method: 'POST', body: { token, password: recovered } })).status, 400);
    assert.equal((await call('/api/auth/login', { method: 'POST', body: { email, password: recovered } })).status, 200);
  });

  await test('an account is locked after many wrong passwords from different addresses', async () => {
    const attempt = (pass, i) => call('/api/auth/login', { method: 'POST', body: { email, password: pass }, headers: { 'X-Forwarded-For': `10.0.0.${i}` } });
    for (let i = 0; i < 20; i += 1) assert.equal((await attempt('wrong-password', i)).status, 401);
    assert.equal((await attempt(recovered, 99)).status, 429);
  });

  console.log(`\n${passed} checks passed.`);
} catch (error) {
  console.error('\nFAILED:', error);
  process.exitCode = 1;
} finally {
  server.kill();
  smtp.close();
}
