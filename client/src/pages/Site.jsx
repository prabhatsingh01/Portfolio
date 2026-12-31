import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Menu, X } from 'lucide-react';
import { Hero, SECTIONS, hasContent, categoriesOf } from '../components/Sections.jsx';
import { Chips, Empty, GitHubIcon, LinkedInIcon } from '../components/ui.jsx';
import ResumeView from '../components/Resume.jsx';
const Markdown = lazy(() => import('../components/Markdown.jsx'));
import { api } from '../lib/api.js';
import { applyTheme } from '../lib/theme.js';

// Reading progress under the header. Written straight to the element, so scrolling never re-renders.
function ScrollProgress() {
  const bar = useRef(null);
  useEffect(() => {
    let frame = 0;
    const paint = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    const queue = () => { frame ||= requestAnimationFrame(paint); };
    paint();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue); };
  }, []);
  return <div ref={bar} className="h-0.5 origin-left scale-x-0 bg-accent" />;
}

function Navbar({ data }) {
  const { settings } = data;
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const { brand = {}, layout = {}, hero = {} } = settings;
  const links = [
    ...(layout.sections || []).filter((s) => s.visible && s.inNav && hasContent(s.id, data)).map((s) => ({ label: s.label, to: s.id === 'home' ? '/' : `/#${s.id}` })),
    ...(layout.links || []).map((l) => ({ label: l.label, href: l.url })),
  ];
  useEffect(() => setOpen(false), [pathname, hash]);
  useEffect(() => {
    const close = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  const render = (l, className) => (l.href
    ? <a key={l.label} className={className} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>
    : <Link key={l.label} className={className} to={l.to} onClick={() => { setOpen(false); if (l.to === '/') window.scrollTo(0, 0); }}>{l.label}</Link>);
  return (
    // Blur behind a sticky bar makes scrolling stutter on phones, so it is desktop only.
    <header className="no-print sticky top-0 z-40 border-b border-ink/10 bg-bg md:bg-bg/90 md:backdrop-blur">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link to="/" className="min-w-0 truncate font-display text-lg font-extrabold sm:text-xl" onClick={() => window.scrollTo(0, 0)}>
          {brand.logo ? <img src={brand.logo} alt={hero.name} className="h-9 w-auto" /> : brand.logoText || hero.name}
        </Link>
        <nav className="hidden items-center gap-5 text-sm font-medium xl:flex" aria-label="Main">
          {links.map((l) => render(l, 'whitespace-nowrap text-ink/70 transition hover:text-accent'))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link to="/resume" className="btn-ghost hidden !min-h-10 !px-4 !py-2 md:inline-flex">{settings.text.resumeButton}</Link>
          <Link to="/#contact" className="btn-primary hidden !min-h-10 !px-4 !py-2 md:inline-flex">{settings.text.hireMe}</Link>
          <button className="icon-btn xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <ScrollProgress />
      {open && (
        <nav aria-label="Mobile" className="rise xl:hidden">
          <div className="wrap grid max-h-[calc(100dvh-4.5rem)] gap-1 overflow-y-auto py-3 sm:grid-cols-2">
            {links.map((l) => render(l, 'rounded-lg px-3 py-3 font-medium hover:bg-ink/5'))}
          </div>
        </nav>
      )}
    </header>
  );
}

function Footer({ settings }) {
  const { footer = {}, social = {} } = settings;
  return (
    <footer className="no-print border-t border-ink/10 py-10 text-sm text-ink/60">
      <div className="wrap flex flex-col items-center gap-5 text-center md:flex-row md:justify-between md:text-left">
        <div>
          <p className="max-w-md">{footer.text}</p>
          <p className="mt-2">© {new Date().getFullYear()} {footer.copyright}</p>
        </div>
        <div className="flex gap-3">
          {social.github && <a className="icon-btn" href={social.github} target="_blank" rel="noreferrer" aria-label="GitHub"><GitHubIcon /></a>}
          {social.linkedin && <a className="icon-btn" href={social.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn"><LinkedInIcon /></a>}
          {[['X', social.twitter], ['Kaggle', social.kaggle], ['Website', social.website]].map(([label, url]) => url && <a key={label} className="btn-ghost" href={url} target="_blank" rel="noreferrer">{label}</a>)}
        </div>
      </div>
    </footer>
  );
}

function useTitle(title, description) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description]);
}

function Home({ data }) {
  const { hash } = useLocation();
  const { seo = {}, layout = {} } = data.settings;
  useTitle(seo.title, seo.description);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (layout.sections || []).filter((s) => s.visible && hasContent(s.id, data)).map((s) => {
    if (s.id === 'home') return <Hero key={s.id} data={data} />;
    const Component = SECTIONS[s.id];
    return Component ? <Component key={s.id} data={data} title={s.label} /> : null;
  });
}

const Page = ({ back, backLabel, children }) => (
  <div className="rise wrap max-w-4xl py-10 sm:py-16">
    <Link to={back} className="no-print mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"><ArrowLeft size={16} />{backLabel}</Link>
    {children}
  </div>
);

const DETAIL = [
  ['problem', 'Problem statement'], ['dataset', 'Dataset'], ['cleaning', 'Data cleaning'], ['preprocessing', 'Data preprocessing'],
  ['featureEngineering', 'Feature engineering'], ['methodology', 'Analysis methodology'], ['algorithm', 'Algorithm'], ['training', 'Model training'],
  ['metrics', 'Evaluation metrics'], ['performance', 'Model performance'], ['insights', 'Key insights'], ['results', 'Results and conclusions'],
];

function ProjectPage({ data }) {
  const { slug } = useParams();
  const p = data.projects.find((x) => x.slug === slug);
  const t = data.settings.text;
  useTitle(p && `${p.title} | ${data.settings.hero?.name}`, p?.summary);
  if (!p) return <Page back="/#projects" backLabel={t.allProjects}><Empty>That project was not found.</Empty></Page>;
  return (
    <Page back="/#projects" backLabel={t.allProjects}>
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">{categoriesOf(t)[p.category]}</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{p.title}</h1>
      <p className="mt-4 text-lg leading-8 text-ink/70">{p.summary}</p>
      <div className="mt-5"><Chips items={p.tech} /></div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        {p.liveUrl && <a className="btn-primary" href={p.liveUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} />{t.liveDemo}</a>}
        {p.githubUrl && <a className="btn-ghost" href={p.githubUrl} target="_blank" rel="noreferrer"><GitHubIcon size={16} />{t.repository}</a>}
        {p.stars != null && <span className="text-sm text-ink/60">★ {p.stars} · {p.forks} forks</span>}
      </div>
      {p.image && <img src={p.image} alt={`${p.title} preview`} className="mt-8 w-full rounded-2xl border border-ink/10 bg-surface" />}
      {p.datasetUrl && <p className="mt-6 text-sm"><a className="font-semibold text-accent underline" href={p.datasetUrl} target="_blank" rel="noreferrer">Dataset source</a></p>}
      {p.description && <Suspense fallback={null}><Markdown className="mt-8">{p.description}</Markdown></Suspense>}
      {!!p.features?.length && (
        <div className="mt-10">
          <h2 className="mb-3 text-xl font-bold">{t.mainFeatures}</h2>
          <ul className="grid list-disc gap-2 pl-5 text-ink/75 sm:grid-cols-2">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
      {p.category !== 'fullstack' && DETAIL.filter(([key]) => p[key]).map(([key, label]) => (
        <section key={key} className="mt-8">
          <h2 className="mb-2 text-xl font-bold">{label}</h2>
          <p className="whitespace-pre-line leading-7 text-ink/75">{p[key]}</p>
        </section>
      ))}
      {!!p.images?.length && (
        <div className="mt-10">
          <h2 className="mb-4 text-xl font-bold">{p.category === 'fullstack' ? 'Gallery' : 'Visualizations'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {p.images.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-ink/10 bg-white">
                <img src={src} alt={`${p.title} figure ${i + 1}`} loading="lazy" className="w-full transition duration-300 hover:scale-105" />
              </a>
            ))}
          </div>
        </div>
      )}
    </Page>
  );
}

function ResumePage({ data }) {
  useTitle(`Resume | ${data.settings.hero?.name}`);
  return <Page back="/" backLabel="Home"><h1 className="no-print mb-6 text-3xl font-extrabold">{data.settings.text.resumeTitle}</h1><ResumeView data={data} /></Page>;
}

// The server puts the content into the page, so the first screen needs no extra request.
// Read once: after this page view, the content is fetched again as usual.
let preloaded = null;
try {
  preloaded = JSON.parse(document.getElementById('site-data').textContent);
  applyTheme(preloaded.settings.brand);
} catch { /* not there (development, or the database was unreachable) */ }

export default function Site() {
  const [data, setData] = useState(preloaded);
  const fresh = useRef(preloaded !== null);
  useEffect(() => { preloaded = null; }, []);
  const [error, setError] = useState('');
  const { pathname, hash } = useLocation();
  const [attempt, setAttempt] = useState(0);

  // Refetch on navigation and when the tab regains focus, so admin edits appear without a redeploy.
  useEffect(() => {
    const load = () => api('/site').then((d) => { applyTheme(d.settings.brand); setData(d); setError(''); }).catch((e) => setError(e.message));
    if (fresh.current) fresh.current = false;
    else load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [pathname, attempt]);
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  if (!data) {
    return (
      <div className="p-10 text-center" role="status">
        <p>{error || 'Loading…'}</p>
        {error && <button className="btn-primary mt-5" onClick={() => { setError(''); setAttempt(attempt + 1); }}>Try again</button>}
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
      <Navbar data={data} />
      <main id="main" className="flex-1">
        <Routes>
          <Route index element={<Home data={data} />} />
          <Route path="projects/:slug" element={<ProjectPage data={data} />} />
          <Route path="resume" element={<ResumePage data={data} />} />
          <Route path="*" element={<div className="wrap py-24 text-center"><h1 className="text-3xl font-bold">{data.settings.text.notFound}</h1><Link className="btn-primary mt-6" to="/">{data.settings.text.goHome}</Link></div>} />
        </Routes>
      </main>
      <Footer settings={data.settings} />
    </div>
  );
}
