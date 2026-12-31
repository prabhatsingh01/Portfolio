// One-off: copies files that the database still links to (on Cloudinary, or in server/uploads)
// into the database and rewrites the links. Safe to run again.
import path from 'node:path';
import { initDatabase, models, Setting, sequelize, Upload } from './db.js';
import { readUpload, saveUpload } from './uploads.js';

const REMOTE = /https:\/\/res\.cloudinary\.com\/[^\s"')\\<>]+/g;
const LOCAL = /\/uploads\/[\w-]+\.\w+/g;
const done = new Map();
let failed = 0;

async function copy(url) {
  if (done.has(url)) return done.get(url);
  let next = url;
  try {
    if (url.startsWith('/uploads/')) {
      const name = path.basename(url);
      // Seed images ship with the code, so they can stay where they are.
      if (!name.startsWith('seed-') && !(await Upload.findByPk(name))) {
        const file = await readUpload(name);
        if (!file) throw new Error('file not found');
        await Upload.create({ name, type: file.type, data: file.data });
      }
    } else {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      next = (await saveUpload({ buffer: Buffer.from(await response.arrayBuffer()) })).url;
      console.log('copied', url);
    }
  } catch (error) {
    failed += 1;
    console.error('could not copy', url, '-', error.message);
  }
  done.set(url, next);
  return next;
}

async function rewrite(value) {
  const text = JSON.stringify(value);
  const urls = [...new Set([...(text.match(REMOTE) || []), ...(text.match(LOCAL) || [])])];
  let out = text;
  for (const url of urls) out = out.replaceAll(url, await copy(url));
  return out === text ? null : JSON.parse(out);
}

await initDatabase();
for (const row of await Setting.findAll()) {
  const value = await rewrite(row.value);
  if (value) await row.update({ value });
}
for (const model of Object.values(models)) {
  for (const row of await model.findAll()) {
    const { id, createdAt, updatedAt, ...fields } = row.toJSON();
    const changed = await rewrite(fields);
    if (changed) await row.update(changed);
  }
}
console.log(failed ? `Finished with ${failed} file(s) not copied.` : 'All files are in the database.');
await sequelize.close();
process.exitCode = failed ? 1 : 0;
