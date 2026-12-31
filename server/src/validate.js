export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const slugify = (value) =>
  String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

const SAFE_URL = /^(https?:\/\/|\/uploads\/|\/(?!\/)|#|mailto:)/i;
export const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function cleanUrl(value, label) {
  const url = String(value ?? '').trim();
  if (url && !SAFE_URL.test(url)) throw new HttpError(400, `${label} must be an http(s) link.`);
  return url;
}

const asList = (value) =>
  (Array.isArray(value) ? value : String(value ?? '').split('\n')).map((x) => String(x).trim().slice(0, 2000)).filter(Boolean).slice(0, 100);

export function cleanValue(field, value) {
  switch (field.type) {
    case 'boolean': return value === true || value === 'true';
    case 'number': return Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;
    case 'list': return asList(value);
    case 'images': return asList(value).map((v) => cleanUrl(v, field.label));
    case 'url': case 'image': case 'file': return cleanUrl(value, field.label);
    case 'color': {
      const colour = String(value ?? '').trim();
      if (colour && !/^#[0-9a-f]{6}$/i.test(colour)) throw new HttpError(400, `${field.label} must be a colour like #2563eb.`);
      return colour;
    }
    case 'select': {
      const allowed = field.options.map(([v]) => v);
      return allowed.includes(value) ? value : field.default;
    }
    case 'sections':
      return (Array.isArray(value) ? value : []).slice(0, 50).filter(Boolean).map((s) => ({
        id: String(s.id), label: String(s.label ?? '').slice(0, 40), visible: !!s.visible, inNav: !!s.inNav,
      }));
    case 'links':
      return (Array.isArray(value) ? value : []).slice(0, 20).filter(Boolean)
        .map((l) => ({ label: String(l.label ?? '').slice(0, 40).trim(), url: cleanUrl(l.url, 'Menu link') }))
        .filter((l) => l.label && l.url);
    default: return String(value ?? '').slice(0, 100_000);
  }
}

// partial = only validate the keys that were sent (used for updates).
export function cleanRecord(fields, body = {}, { partial = false } = {}) {
  const out = {};
  for (const field of fields) {
    if (partial && !(field.name in body)) continue;
    const value = cleanValue(field, body[field.name] ?? field.default);
    if (field.required && !String(value).trim()) throw new HttpError(400, `${field.label} is required.`);
    out[field.name] = value;
  }
  return out;
}
