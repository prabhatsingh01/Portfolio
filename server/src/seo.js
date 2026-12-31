import fs from 'node:fs/promises';
import path from 'node:path';
import { models } from './db.js';
import { getSite } from './api.js';
import { config } from './config.js';

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const baseUrl = (req) => config.siteUrl || `${req.protocol}://${req.get('host')}`;
const absolute = (req, url) => (url && url.startsWith('/') ? baseUrl(req) + url : url);

export function robots(req, res) {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
}

export async function sitemap(req, res) {
  const projects = await models.projects.findAll({ where: { published: true } });
  const paths = ['/', '/resume', ...projects.map((p) => `/projects/${p.slug}`)];
  const body = paths.map((p) => `<url><loc>${escape(baseUrl(req) + p)}</loc></url>`).join('');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
}

// The built index.html: from the client service on Vercel, from disk everywhere else.
let remoteTemplate;
async function readTemplate() {
  if (!config.clientUrl) return fs.readFile(path.join(config.clientDist, 'index.html'), 'utf8');
  if (remoteTemplate) return remoteTemplate;
  const response = await fetch(new URL('index.html', config.clientUrl), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`The client service answered ${response.status}.`);
  remoteTemplate = await response.text();
  return remoteTemplate;
}

// Serves the single-page app with per-route meta tags so link previews and crawlers see real content.
export async function page(req, res) {
  let html;
  try {
    html = await readTemplate();
  } catch (error) {
    console.error('Page template unavailable:', error.message);
    return res.status(503).type('text/plain').send('The website has not been built yet. Run "npm run build", or use "npm run dev".');
  }
  let site;
  try {
    site = await getSite();
  } catch (error) {
    // Still deliver the app so it can show its own retry screen.
    console.error('Page metadata unavailable:', error.message);
    return res.type('html').send(html);
  }
  const { settings } = site;
  const seo = settings.seo || {};
  let title = seo.title || settings.hero?.name || 'Portfolio';
  let description = seo.description || '';
  let image = seo.image || settings.hero?.photo || '';
  let status = 200;
  const [, section, slug] = req.path.split('/');
  if (slug && section === 'projects') {
    const item = await models.projects.findOne({ where: { slug, published: true } });
    if (item) {
      title = `${item.title} | ${settings.hero?.name || ''}`;
      description = item.summary || description;
      image = item.image || image;
    } else status = 404;
  }
  const tags = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    `<meta name="keywords" content="${escape(seo.keywords)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${escape(baseUrl(req) + req.path)}">`,
    image ? `<meta property="og:image" content="${escape(absolute(req, image))}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    req.path.startsWith('/admin') ? '<meta name="robots" content="noindex">' : '',
    settings.brand?.favicon ? `<link rel="icon" href="${escape(settings.brand.favicon)}">` : '',
  ].join('\n    ');
  // The content travels with the page, so the browser does not have to ask for it again.
  const data = req.path.startsWith('/admin') ? ''
    : `<script type="application/json" id="site-data">${JSON.stringify(site).replace(/</g, '\\u003c')}</script>`;
  res.status(status).type('html').send(html
    .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => tags)
    .replace('</body>', () => `${data}</body>`));
}
