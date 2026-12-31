import { Router } from 'express';
import { Op } from 'sequelize';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { models, Setting, Message, Repo } from './db.js';
import { resources, settings } from './schema.js';
import { cleanRecord, slugify, HttpError, EMAIL } from './validate.js';
import { requireAdmin } from './auth.js';
import { receive, saveUpload } from './uploads.js';
import { notifyAdmin } from './mail.js';
import { background } from './background.js';
import { syncRepos } from './github.js';
import { config } from './config.js';

export async function allSettings() {
  const rows = await Setting.findAll();
  const stored = Object.fromEntries(rows.filter((r) => Object.hasOwn(settings, r.key)).map((r) => [r.key, r.value]));
  return { ...stored, text: withDefaults('text', stored.text) };
}

// Empty or never-saved values fall back to the built-in wording.
function withDefaults(key, value = {}) {
  const out = { ...value };
  for (const field of settings[key].fields) if (field.default !== undefined && !out[field.name]) out[field.name] = field.default;
  return out;
}

// The public page is built once and reused, so traffic spikes do not hit the database
// and the site stays up with its last content if the database is briefly unreachable.
let cache = null;
let cachedAt = 0;
let revision = 0;
const CACHE_MS = 30_000;
export const clearCache = () => { revision += 1; cachedAt = 0; };

const ordered = [['order', 'ASC'], ['id', 'ASC']];

export const publicRouter = Router();

async function buildSite() {
  const list = (name) => models[name].findAll({ where: { published: true }, order: ordered });
  const [config_, services, projects, skills, experience, education, certifications, learning, timeline, repos] = await Promise.all([
    allSettings(), list('services'), list('projects'), list('skills'), list('experience'), list('education'), list('certifications'),
    list('learning'), list('timeline'),
    Repo.findAll({ order: [['pushedAt', 'DESC']] }),
  ]);
  const stats = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  return {
    settings: config_,
    services,
    projects: projects.map((p) => {
      const repo = stats.get((p.repoName || '').toLowerCase());
      return { ...p.toJSON(), stars: repo?.stars, forks: repo?.forks, language: repo?.language };
    }),
    skills, experience, education, certifications, learning, timeline,
    repos: repos.filter((r) => r.selected),
  };
}

publicRouter.get('/site', async (req, res) => {
  if (cache && Date.now() - cachedAt < CACHE_MS) return res.json(cache);
  const started = revision;
  try {
    const fresh = await buildSite();
    if (started === revision) { cache = fresh; cachedAt = Date.now(); }
    res.json(fresh);
  } catch (error) {
    console.error('Could not load content:', error.message);
    if (!cache) throw new HttpError(503, 'The website is temporarily unavailable. Please try again shortly.');
    res.json(cache);
  }
});

publicRouter.get('/resume/download', async (req, res) => {
  const resume = (await Setting.findByPk('resume'))?.value;
  if (!resume?.file) throw new HttpError(404, 'No resume has been uploaded yet.');
  const owner = (await Setting.findByPk('hero'))?.value?.name || 'Resume';
  const filename = `${slugify(owner) || 'resume'}-resume.pdf`;
  if (resume.file.startsWith('/uploads/')) {
    const file = path.join(config.uploadDir, path.basename(resume.file));
    if (!fs.existsSync(file)) throw new HttpError(404, 'Resume file is missing. Please upload it again.');
    return res.download(file, filename);
  }
  // Only proxy files that live in our own Cloudinary storage.
  if (!resume.file.startsWith('https://res.cloudinary.com/')) return res.redirect(resume.file);
  const remote = await fetch(resume.file, { signal: AbortSignal.timeout(15000) });
  if (!remote.ok) throw new HttpError(502, 'The resume could not be fetched.');
  res.attachment(filename);
  Readable.fromWeb(remote.body).pipe(res);
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5,
  message: { error: 'Too many messages from this connection. Please try again later.' },
});

publicRouter.post('/contact', contactLimiter, async (req, res) => {
  const body = req.body || {};
  // Honeypot field and minimum fill time: bots get a normal-looking success and nothing is stored.
  if (body.company || Number(body.elapsed) < 2500) return res.status(201).json({ ok: true });
  const data = {};
  for (const [key, max] of [['name', 100], ['email', 150], ['subject', 150], ['message', 4000]]) {
    const value = String(body[key] ?? '').trim();
    if (!value) throw new HttpError(400, `Please enter your ${key}.`);
    if (value.length > max) throw new HttpError(400, `Your ${key} is too long (maximum ${max} characters).`);
    data[key] = value;
  }
  if (!EMAIL.test(data.email)) throw new HttpError(400, 'Please enter a valid email address.');
  if ((data.message.match(/https?:\/\//gi) || []).length > 3) throw new HttpError(400, 'Please remove some of the links from your message.');
  const saved = await Message.create(data);
  res.status(201).json({ ok: true });
  background(notifyAdmin(data).then((emailStatus) => saved.update({ emailStatus })).catch((e) => console.error(e.message)));
});

export const adminRouter = Router();
adminRouter.use(requireAdmin);
// Any change made in the admin panel drops the cached page before the reply is sent.
adminRouter.use((req, res, next) => {
  if (req.method !== 'GET') {
    const json = res.json.bind(res);
    res.json = (body) => { clearCache(); return json(body); };
  }
  next();
});

adminRouter.get('/schema', (req, res) => res.json({ resources, settings }));

adminRouter.get('/stats', async (req, res) => {
  const count = (name, where) => models[name].count({ where });
  const [total, fullstack, datascience, ml, skills, experience, certifications, messages, unread, recent] = await Promise.all([
    count('projects'), count('projects', { category: 'fullstack' }), count('projects', { category: 'datascience' }),
    count('projects', { category: 'ml' }), count('skills'), count('experience'), count('certifications'),
    Message.count(), Message.count({ where: { read: false } }),
    Message.findAll({ order: [['createdAt', 'DESC']], limit: 5 }),
  ]);
  const since = new Date(Date.now() - 14 * 86400000);
  const [dates, site, hidden, education] = await Promise.all([
    Message.findAll({ where: { createdAt: { [Op.gte]: since } }, attributes: ['createdAt'] }),
    allSettings(),
    count('projects', { published: false }),
    count('education', { published: true }),
  ]);
  const [shownExperience, shownCertifications] = await Promise.all([
    count('experience', { published: true }), count('certifications', { published: true }),
  ]);
  // The browser groups these into days, so days follow the admin's own time zone.
  const checklist = [
    ['photo', 'Add your profile photo', !!site.hero?.photo, 'settings/hero'],
    ['resume', 'Upload your resume PDF', !!site.resume?.file, 'settings/resume'],
    ['experience', 'Add your experience', shownExperience > 0, 'experience'],
    ['education', 'Add your education', education > 0, 'education'],
    ['certifications', 'Add a certification', shownCertifications > 0, 'certifications'],
    ['phone', 'Add a phone or WhatsApp number', !!site.contact?.phone, 'settings/contact'],
    ['email', 'Turn on email notifications', !!(config.smtp.host && config.smtp.to), null],
  ].map(([id, label, done, to]) => ({ id, label, done, to }));
  res.json({
    total, fullstack, datascience, ml, skills, experience, certifications, messages, unread, recent, checklist,
    activity: dates.map((m) => m.createdAt), hidden,
  });
});

adminRouter.post('/upload', receive, async (req, res) => res.status(201).json(await saveUpload(req.file)));

adminRouter.get('/settings/:key', async (req, res) => {
  if (!Object.hasOwn(settings, req.params.key)) throw new HttpError(404, 'Unknown settings group.');
  const value = (await Setting.findByPk(req.params.key))?.value || {};
  res.json(withDefaults(req.params.key, value));
});

adminRouter.put('/settings/:key', async (req, res) => {
  const { key } = req.params;
  if (!Object.hasOwn(settings, key)) throw new HttpError(404, 'Unknown settings group.');
  const value = cleanRecord(settings[key].fields, req.body);
  await Setting.upsert({ key, value });
  res.json(value);
});

adminRouter.get('/messages', async (req, res) => res.json(await Message.findAll({ order: [['createdAt', 'DESC']] })));

const byId = async (model, id) => {
  const row = /^\d{1,9}$/.test(id) ? await model.findByPk(Number(id)) : null;
  if (!row) throw new HttpError(404, 'That item no longer exists.');
  return row;
};

adminRouter.patch('/messages/:id', async (req, res) => {
  const row = await byId(Message, req.params.id);
  const patch = {};
  if (typeof req.body?.read === 'boolean') patch.read = req.body.read;
  if (['pending', 'replied', 'no_reply_needed'].includes(req.body?.replyStatus)) patch.replyStatus = req.body.replyStatus;
  res.json(await row.update(patch));
});

adminRouter.delete('/messages/:id', async (req, res) => {
  await (await byId(Message, req.params.id)).destroy();
  res.json({ ok: true });
});

adminRouter.get('/github', async (req, res) => res.json(await Repo.findAll({ order: [['pushedAt', 'DESC']] })));

adminRouter.post('/github/refresh', async (req, res) => res.json({ count: await syncRepos() }));

adminRouter.patch('/github/:id', async (req, res) => {
  const repo = /^\d{1,15}$/.test(req.params.id) ? await Repo.findByPk(req.params.id) : null;
  if (!repo) throw new HttpError(404, 'Repository not found.');
  res.json(await repo.update({ selected: !!req.body?.selected }));
});

// Creates an unpublished case study pre-filled from a repository.
adminRouter.post('/github/:id/import', async (req, res) => {
  const repo = /^\d{1,15}$/.test(req.params.id) ? await Repo.findByPk(req.params.id) : null;
  if (!repo) throw new HttpError(404, 'Repository not found.');
  const title = repo.name.replace(/[-_]+/g, ' ');
  const project = await models.projects.create({
    title, slug: await uniqueSlug(models.projects, title), summary: repo.description, githubUrl: repo.url,
    liveUrl: repo.homepage, repoName: repo.name, tech: repo.language ? [repo.language] : [], published: false,
    category: repo.language === 'Jupyter Notebook' ? 'ml' : 'fullstack',
  });
  res.status(201).json(project);
});

async function uniqueSlug(model, source, ignoreId) {
  const base = slugify(source) || 'item';
  for (let i = 1; ; i += 1) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const found = await model.findOne({ where: { slug } });
    if (!found || found.id === ignoreId) return slug;
  }
}

const resourceOf = (req) => {
  const name = req.params.resource;
  if (!Object.hasOwn(resources, name)) throw new HttpError(404, 'Unknown content type.');
  return { def: resources[name], Model: models[name], name };
};

async function finalise(def, Model, data, existing) {
  if (def.slugFrom && ('slug' in data || !existing)) {
    data.slug = await uniqueSlug(Model, data.slug || data[def.slugFrom] || existing?.[def.slugFrom], existing?.id);
  }
  return data;
}

adminRouter.get('/content/:resource', async (req, res) => {
  const { Model } = resourceOf(req);
  res.json(await Model.findAll({ order: ordered }));
});

adminRouter.post('/content/:resource', async (req, res) => {
  const { def, Model } = resourceOf(req);
  const data = await finalise(def, Model, cleanRecord(def.fields, req.body));
  if (def.fields.some((f) => f.name === 'order') && !data.order) data.order = (Number(await Model.max('order')) || 0) + 1;
  res.status(201).json(await Model.create(data));
});

adminRouter.put('/content/:resource/reorder', async (req, res) => {
  const { Model } = resourceOf(req);
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 1000).filter(Number.isInteger) : [];
  await Model.sequelize.transaction(async (transaction) => {
    for (const [index, id] of ids.entries()) await Model.update({ order: index + 1 }, { where: { id }, transaction });
  });
  res.json({ ok: true });
});

adminRouter.put('/content/:resource/:id', async (req, res) => {
  const { def, Model } = resourceOf(req);
  const row = await byId(Model, req.params.id);
  const data = await finalise(def, Model, cleanRecord(def.fields, req.body, { partial: true }), row);
  res.json(await row.update(data));
});

adminRouter.delete('/content/:resource/:id', async (req, res) => {
  const { Model } = resourceOf(req);
  await (await byId(Model, req.params.id)).destroy();
  res.json({ ok: true });
});
