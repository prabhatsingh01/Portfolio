import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CalendarCheck, Check, Circle, Clock, Code2, Database, Download, ExternalLink, FileText, GitFork, Globe, LayoutDashboard, Mail, MapPin, Phone, Search, Send, ServerCog, ShoppingCart, Smartphone, Star } from 'lucide-react';
import { Chips, Empty, GitHubIcon, LinkedInIcon, Reveal, Section } from './ui.jsx';
import { api } from '../lib/api.js';
import ResumeView from './Resume.jsx';

export function Hero({ data }) {
  const { hero = {}, social = {}, resume = {}, text: t } = data.settings;
  const words = (hero.headline || '').split(' ');
  const shots = data.projects.filter((p) => p.image && p.category === 'fullstack').sort((a, b) => Number(b.featured) - Number(a.featured));
  const live = data.projects.filter((p) => p.liveUrl);
  return (
    <section id="home" className="relative overflow-hidden">
      <div aria-hidden="true" className="hero-grid absolute inset-0" />
      <div className="wrap relative grid items-center gap-12 pb-12 pt-5 sm:pb-20 sm:pt-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div className="min-w-0">
          {hero.availability && (
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-ink/10 bg-surface px-4 py-2 text-sm font-semibold shadow-sm">
              <span className="relative flex h-2.5 w-2.5"><span className="absolute h-full w-full animate-ping rounded-full bg-green-500 opacity-60" /><span className="relative h-2.5 w-2.5 rounded-full bg-green-500" /></span>
              {hero.availability}
            </p>
          )}
          <p className="mb-3 text-sm font-semibold text-accent">{t.greeting} {hero.name}</p>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.5rem]" aria-label={hero.headline}>
            {words.map((word, i) => (
              <span key={i} aria-hidden="true">
                <span className={`rise inline-block ${i >= words.length - 2 ? 'text-accent' : ''}`} style={{ animationDelay: `${i * 0.04}s` }}>{word}</span>{' '}
              </span>
            ))}
          </h1>
          <ul className="mt-6 flex flex-wrap gap-2">
            {(hero.designation || '').split('|').filter((x) => x.trim()).map((role) => <li key={role} className="chip">{role.trim()}</li>)}
          </ul>
          <p className="mt-6 max-w-xl leading-7 text-ink/70 sm:text-lg sm:leading-8">{hero.intro}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a className="btn-primary !min-h-12 !px-6" href="#contact">{hero.contactLabel || 'Start a project'} <ArrowRight size={16} /></a>
            <a className="btn-ghost !min-h-12 !px-6" href="#projects">{hero.workLabel || 'View My Work'}</a>
            {resume.file && <a className="btn-ghost !min-h-12" href="/api/resume/download"><Download size={16} /> {hero.resumeLabel || 'Download Resume'}</a>}
          </div>
          <div className="mt-6 flex items-center gap-3">
            {social.github && <a className="icon-btn" href={social.github} target="_blank" rel="noreferrer" aria-label="GitHub profile"><GitHubIcon /></a>}
            {social.linkedin && <a className="btn-ghost" href={social.linkedin} target="_blank" rel="noreferrer"><LinkedInIcon />{t.linkedinButton}</a>}
          </div>
        </div>
        <div className="rise min-w-0">
          {hero.photo ? (
            <img src={hero.photo} alt={hero.name} fetchPriority="high" className="mx-auto aspect-square w-full max-w-sm rounded-[2rem] border border-ink/10 bg-surface object-cover p-3 shadow-2xl shadow-ink/10" />
          ) : shots.length ? (
            <div className="relative mx-auto max-w-xl pb-14 sm:pb-20">
              <BrowserFrame project={shots[0]} priority className="relative w-[92%]" />
              {shots[1] && <BrowserFrame project={shots[1]} className="float absolute bottom-0 right-0 w-[62%]" />}
            </div>
          ) : null}
        </div>
      </div>
      {!!live.length && (
        <div className="relative border-y border-ink/10 bg-surface">
          <div className="wrap flex flex-col items-center gap-3 py-5 text-sm md:flex-row md:gap-8">
            <p className="font-semibold text-ink/50">{t.liveSites}</p>
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              {live.map((p) => <li key={p.id}><a className="inline-flex min-h-9 items-center gap-1 font-display font-bold hover:text-accent" href={p.liveUrl} target="_blank" rel="noreferrer">{p.title.split(':')[0]} <ArrowUpRight size={14} /></a></li>)}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

const BrowserFrame = ({ project, className, priority }) => (
  <Link to={`/projects/${project.slug}`} className={`block overflow-hidden rounded-xl border border-ink/10 bg-surface shadow-2xl shadow-ink/15 transition hover:border-accent ${className}`}>
    <span className="flex gap-1.5 border-b border-ink/10 px-3 py-2" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-ink/15" />)}</span>
    <img src={project.image} alt={project.title} width="640" height="400" decoding="async" fetchPriority={priority ? 'high' : 'low'} className="aspect-[16/10] h-auto w-full object-cover object-top" />
  </Link>
);

const SERVICE_ICONS = { globe: Globe, calendar: CalendarCheck, dashboard: LayoutDashboard, server: ServerCog, code: Code2, database: Database, phone: Smartphone, cart: ShoppingCart };

function Services({ data, title }) {
  return (
    <Section id="services" eyebrow={title} title={data.settings.text.servicesTitle}>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {data.services.map((s, i) => {
          const Icon = SERVICE_ICONS[s.icon] || Globe;
          return (
            <Reveal key={s.id} delay={(i % 4) * 0.08}>
              <article className="card card-hover group flex h-full flex-col">
                <span className="mb-5 inline-flex w-fit rounded-xl bg-accent/10 p-3 text-accent transition group-hover:bg-accent group-hover:text-white"><Icon size={24} /></span>
                <h3 className="text-lg font-bold">{s.title}</h3>
                <p className="mb-4 mt-2 text-sm leading-6 text-ink/65">{s.description}</p>
                <ul className="mb-5 space-y-2 text-sm">{(s.points || []).map((p) => <li key={p} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-accent" />{p}</li>)}</ul>
                <a href="#contact" onClick={() => window.dispatchEvent(new CustomEvent('enquire', { detail: s.title }))} className="mt-auto inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-accent">{data.settings.text.enquire} <ArrowRight size={14} /></a>
              </article>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

function Process({ data, title }) {
  const { process: process_ = {}, cta = {} } = data.settings;
  return (
    <Section id="process" eyebrow={title} title={process_.heading || 'How I work'}>
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {(process_.steps || []).map((step, i) => {
          const [name, ...rest] = step.split(':');
          return (
            <Reveal key={step} delay={i * 0.08}>
              <li className="card h-full">
                <span className="font-display text-4xl font-extrabold text-accent/25">0{i + 1}</span>
                <h3 className="mt-3 font-bold">{name}</h3>
                <p className="mt-2 text-sm leading-6 text-ink/65">{rest.join(':').trim()}</p>
              </li>
            </Reveal>
          );
        })}
      </ol>
      {cta.heading && (
        <Reveal className="mt-10">
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-ink p-7 text-bg sm:p-10 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-2xl font-extrabold sm:text-3xl">{cta.heading}</h3>
              <p className="mt-2 max-w-xl text-bg/70">{cta.text}</p>
            </div>
            <a href="#contact" className="btn-primary !min-h-12 w-full shrink-0 !px-7 md:w-auto">{cta.button || 'Start a project'} <ArrowRight size={16} /></a>
          </div>
        </Reveal>
      )}
    </Section>
  );
}

function About({ data, title }) {
  const about = data.settings.about || {};
  return (
    <Section id="about" eyebrow={title} title={about.heading}>
      <p className="-mt-6 mb-10 max-w-2xl leading-7 text-ink/70">{about.intro}</p>
      <div className="grid gap-5 md:grid-cols-2">
        {[[about.devTitle, about.devPoints, Code2], [about.dataTitle, about.dataPoints, Database]].map(([heading, points = [], Icon], i) => (
          <Reveal key={i} delay={i * 0.1}>
            <div className="card card-hover h-full">
              <span className="mb-4 inline-flex rounded-xl bg-accent/10 p-3 text-accent"><Icon size={22} /></span>
              <h3 className="mb-4 text-xl font-bold">{heading}</h3>
              <ul className="space-y-2.5 text-sm text-ink/75">
                {points.map((p) => <li key={p} className="flex gap-2.5"><Check size={16} className="mt-0.5 shrink-0 text-accent" />{p}</li>)}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
      {!!data.timeline.length && (
        <div className="mt-14">
          <h3 className="mb-6 text-xl font-bold">{data.settings.text.journeyTitle}</h3>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.timeline.map((t, i) => (
              <Reveal key={t.id} delay={i * 0.08}>
                <li className="border-l-2 border-accent/30 pl-5">
                  <p className="text-sm font-semibold text-accent">{t.period}</p>
                  <h4 className="font-bold">{t.title}</h4>
                  <p className="mt-1 text-sm leading-6 text-ink/65">{t.description}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      )}
    </Section>
  );
}

function Skills({ data, title }) {
  const groups = Object.entries(data.skills.reduce((all, s) => ({ ...all, [s.category]: [...(all[s.category] || []), s] }), {}));
  return (
    <Section id="skills" eyebrow={title} title={data.settings.text.skillsTitle}>
      {!groups.length && <Empty>Skills will be added soon.</Empty>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map(([category, list], i) => (
          <Reveal key={category} delay={(i % 3) * 0.08}>
            <div className="card h-full">
              <h3 className="mb-4 font-bold">{category}</h3>
              <ul className="flex flex-wrap gap-2">
                {list.map((s) => (
                  <li key={s.id} title={s.description || undefined}
                    className="rounded-lg border border-ink/10 px-3 py-1.5 text-sm transition hover:-translate-y-0.5 hover:border-accent hover:text-accent">
                    {s.name}
                    {s.level === 'learning' && <span className="ml-1.5 text-[11px] font-medium text-accent">learning</span>}
                  </li>
                ))}
              </ul>
              {list.filter((s) => s.description).map((s) => <p key={s.id} className="mt-3 text-xs text-ink/60"><b>{s.name}:</b> {s.description}</p>)}
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

export const categoriesOf = (t) => ({ fullstack: t.catFullstack, datascience: t.catDatascience, ml: t.catMl });

function ProjectCard({ project: p, text: t }) {
  const CATEGORIES = categoriesOf(t);
  return (
    <article className="card card-hover group flex h-full flex-col overflow-hidden !p-0">
      <Link to={`/projects/${p.slug}`} className="block aspect-[16/10] overflow-hidden bg-ink/5" tabIndex={-1} aria-hidden="true">
        {p.image
          ? <img src={p.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
          : <span className="flex h-full items-center justify-center font-display text-4xl font-bold text-ink/25">{p.title.slice(0, 2)}</span>}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-accent">
          {CATEGORIES[p.category]}
          {p.featured && <span className="chip normal-case tracking-normal"><Star size={12} className="mr-1" />{t.featured}</span>}
        </p>
        <h3 className="text-lg font-bold leading-snug"><Link to={`/projects/${p.slug}`} className="hover:text-accent">{p.title}</Link></h3>
        <p className="mb-4 mt-2 text-sm leading-6 text-ink/65">{p.summary}</p>
        <div className="mt-auto"><Chips items={p.tech} max={5} /></div>
        <div className="mt-4 flex items-center gap-4 border-t border-ink/10 pt-3 text-sm font-semibold">
          <Link to={`/projects/${p.slug}`} className="inline-flex min-h-9 items-center gap-1 text-accent">{t.details} <ArrowRight size={14} /></Link>
          {p.githubUrl && <a href={p.githubUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 hover:text-accent"><GitHubIcon size={15} /> {t.code}</a>}
          {p.liveUrl && <a href={p.liveUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 hover:text-accent"><ExternalLink size={15} /> {t.live}</a>}
        </div>
      </div>
    </article>
  );
}

function Projects({ data, title }) {
  const t = data.settings.text;
  const CATEGORIES = categoriesOf(t);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const list = data.projects
    .filter((p) => (category === 'all' || p.category === category)
      && (!needle || [p.title, p.summary, ...(p.tech || [])].join(' ').toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.featured) - Number(a.featured));
  return (
    <Section id="projects" eyebrow={title} title={t.projectsTitle}>
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by category">
          {[['all', t.catAll], ...Object.entries(CATEGORIES)].map(([key, label]) => (
            <button key={key} onClick={() => setCategory(key)} aria-pressed={category === key}
              className={`btn shrink-0 !px-4 ${category === key ? 'bg-ink text-bg' : 'border border-ink/15 bg-surface hover:border-accent'}`}>
              {label} <span className="text-xs opacity-60">{key === 'all' ? data.projects.length : data.projects.filter((p) => p.category === key).length}</span>
            </button>
          ))}
        </div>
        <label className="relative block lg:w-72">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" />
          <span className="sr-only">{t.searchProjects}</span>
          <input className="input !pl-10" type="search" placeholder={t.searchProjects} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {!list.length && <Empty>{t.noProjects}</Empty>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => <div key={p.id} className="rise min-w-0"><ProjectCard project={p} text={t} /></div>)}
      </div>
    </Section>
  );
}

function Experience({ data, title }) {
  return (
    <Section id="experience" eyebrow={title} title={data.settings.text.experienceTitle}>
      {!data.experience.length && <Empty>Experience details will be added soon.</Empty>}
      <div className="space-y-5">
        {data.experience.map((e) => (
          <Reveal key={e.id}>
            <article className="card grid gap-4 md:grid-cols-[14rem_1fr]">
              <div>
                <p className="text-sm font-semibold text-accent">{[e.startDate, e.endDate || (e.startDate && 'Present')].filter(Boolean).join(' – ')}</p>
                <p className="chip mt-2">{e.employmentType}</p>
              </div>
              <div>
                <h3 className="text-lg font-bold">{e.title}</h3>
                <p className="text-sm text-ink/65">{e.company}</p>
                {[['Responsibilities', e.responsibilities], ['Achievements', e.achievements]].map(([label, items]) => !!items?.length && (
                  <div key={label} className="mt-4">
                    <h4 className="text-sm font-bold">{label}</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink/70">{items.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                ))}
                {!!e.tech?.length && <div className="mt-4"><Chips items={e.tech} /></div>}
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

const Credential = ({ item }) => (
  <p className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-accent">
    {item.credentialUrl && <a href={item.credentialUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1">Verify <ArrowUpRight size={14} /></a>}
    {item.file && <a href={item.file} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><FileText size={14} /> Certificate</a>}
  </p>
);

function Education({ data, title }) {
  return (
    <Section id="education" eyebrow={title} title={data.settings.text.educationTitle}>
      {!data.education.length && <Empty>Education details will be added soon.</Empty>}
      <div className="grid gap-5 md:grid-cols-2">
        {data.education.map((e) => (
          <Reveal key={e.id}>
            <article className="card h-full">
              <p className="text-sm font-semibold text-accent">{[e.startDate, e.endDate].filter(Boolean).join(' – ')}</p>
              <h3 className="text-lg font-bold">{e.degree}</h3>
              <p className="text-sm text-ink/65">{[e.institution, e.grade].filter(Boolean).join(' · ')}</p>
              {e.description && <p className="mt-3 text-sm leading-6 text-ink/70">{e.description}</p>}
              <Credential item={e} />
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

function Certifications({ data, title }) {
  return (
    <Section id="certifications" eyebrow={title} title={data.settings.text.certificationsTitle}>
      {!data.certifications.length && <Empty>Certifications will be added soon.</Empty>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.certifications.map((c) => (
          <Reveal key={c.id}>
            <article className="card card-hover h-full">
              <p className="chip mb-3">{c.category}</p>
              <h3 className="font-bold">{c.title}</h3>
              <p className="text-sm text-ink/65">{[c.provider, c.date].filter(Boolean).join(' · ')}</p>
              <Credential item={c} />
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

const STATUS = {
  completed: ['Completed', Check, 'bg-accent text-white'],
  current: ['Currently learning', Clock, 'bg-accent/10 text-accent'],
  upcoming: ['Upcoming', Circle, 'bg-ink/5 text-ink/50'],
};

function Learning({ data }) {
  return (
    <Section id="learning" eyebrow={data.settings.text.learningEyebrow} title={data.settings.text.learningTitle}>
      {!data.learning.length && <Empty>The roadmap will be added soon.</Empty>}
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
        {Object.entries(STATUS).filter(([status]) => data.learning.some((t) => t.status === status)).map(([status, [label, Icon, tone]]) => {
          const list = data.learning.filter((t) => t.status === status);
          return (
            <div key={status}>
              <h3 className="mb-5 flex items-center gap-3 font-bold">
                <span className={`rounded-full p-2 ${tone}`}><Icon size={16} /></span>{data.settings.text[`status${status[0].toUpperCase()}${status.slice(1)}`] || label}
                <span className="text-sm font-normal text-ink/50">{list.length}</span>
              </h3>
              {!list.length && <p className="text-sm text-ink/50">Nothing here yet.</p>}
              <ol className="space-y-3 border-l-2 border-ink/10 pl-4">
                {list.map((t, i) => (
                  <Reveal key={t.id} delay={i * 0.04}>
                    <li className={`card !p-4 ${status === 'upcoming' ? 'border-dashed' : ''}`}>
                      <p className="text-sm font-semibold">{t.topic}</p>
                      <p className="text-xs text-ink/55">{[t.category, status === 'completed' && t.completedOn].filter(Boolean).join(' · ')}</p>
                      {t.description && <p className="mt-1.5 text-xs leading-5 text-ink/65">{t.description}</p>}
                    </li>
                  </Reveal>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Repositories({ data, title }) {
  if (!data.repos.length) return null;
  return (
    <Section id="github" eyebrow={title} title={data.settings.text.githubTitle}>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.repos.map((r) => (
          <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="card card-hover flex flex-col">
            <h3 className="flex items-center gap-2 font-bold"><GitHubIcon size={16} />{r.name}</h3>
            <p className="my-3 line-clamp-3 text-sm text-ink/65">{r.description || 'No description provided.'}</p>
            <p className="mt-auto flex flex-wrap gap-4 text-xs text-ink/60">
              {r.language && <span>{r.language}</span>}
              <span className="inline-flex items-center gap-1"><Star size={13} />{r.stars}</span>
              <span className="inline-flex items-center gap-1"><GitFork size={13} />{r.forks}</span>
            </p>
          </a>
        ))}
      </div>
    </Section>
  );
}

const Resume = ({ data, title }) => (
  <Section id="resume" eyebrow={title} title={data.settings.text.resumeTitle}><ResumeView data={data} /></Section>
);

function Contact({ data, title }) {
  const { contact = {}, social = {}, text: t } = data.settings;
  const [state, setState] = useState({ status: 'idle', message: '' });
  const [openedAt] = useState(() => Date.now());
  const [subject, setSubject] = useState('');
  useEffect(() => {
    const pick = (e) => setSubject(e.detail);
    window.addEventListener('enquire', pick);
    return () => window.removeEventListener('enquire', pick);
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setState({ status: 'sending', message: '' });
    try {
      await api('/contact', { method: 'POST', body: { ...Object.fromEntries(new FormData(form)), elapsed: Date.now() - openedAt } });
      form.reset();
      setSubject('');
      setState({ status: 'success', message: t.formSuccess });
    } catch (error) {
      setState({ status: 'error', message: error.message });
    }
  }

  return (
    <Section id="contact" eyebrow={title} title={contact.heading}>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4 text-sm">
          <p className="leading-7 text-ink/70">{contact.text}</p>
          {contact.email && <a className="flex items-center gap-3 break-all font-medium hover:text-accent" href={`mailto:${contact.email}`}><Mail size={18} className="shrink-0 text-accent" />{contact.email}</a>}
          {contact.phone && <a className="flex items-center gap-3 font-medium hover:text-accent" href={`tel:${contact.phone}`}><Phone size={18} className="text-accent" />{contact.phone}</a>}
          {contact.location && <p className="flex items-center gap-3 font-medium"><MapPin size={18} className="text-accent" />{contact.location}</p>}
          <div className="flex gap-3 pt-2">
            {social.github && <a className="icon-btn" href={social.github} target="_blank" rel="noreferrer" aria-label="GitHub"><GitHubIcon /></a>}
            {social.linkedin && <a className="btn-ghost" href={social.linkedin} target="_blank" rel="noreferrer"><LinkedInIcon />{t.linkedinButton}</a>}
          </div>
        </div>
        <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
          <label><span className="label">{t.formName}</span><input className="input" name="name" required maxLength={100} autoComplete="name" /></label>
          <label><span className="label">{t.formEmail}</span><input className="input" type="email" name="email" required maxLength={150} autoComplete="email" /></label>
          {!!data.services.length && (
            <fieldset className="sm:col-span-2">
              <legend className="label">{t.formNeed}</legend>
              <div className="flex flex-wrap gap-2">
                {data.services.map((s) => (
                  <button type="button" key={s.id} onClick={() => setSubject(s.title)} aria-pressed={subject === s.title}
                    className={`min-h-10 rounded-full border px-4 text-sm font-medium transition ${subject === s.title ? 'border-accent bg-accent text-white' : 'border-ink/15 hover:border-accent'}`}>{s.title}</button>
                ))}
              </div>
            </fieldset>
          )}
          <label className="sm:col-span-2"><span className="label">{t.formSubject}</span><input className="input" name="subject" required maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
          <label className="sm:col-span-2"><span className="label">{t.formMessage}</span><textarea className="input min-h-32" name="message" required maxLength={4000} /></label>
          <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
          <div className="sm:col-span-2">
            <button className="btn-primary w-full sm:w-auto" disabled={state.status === 'sending'}><Send size={16} />{state.status === 'sending' ? '…' : t.formSend}</button>
            <p role="status" className={`mt-3 text-sm font-medium ${state.status === 'error' ? 'text-red-600' : 'text-green-700'}`}>{state.message}</p>
          </div>
        </form>
      </div>
    </Section>
  );
}

// Visitors never see a section that has nothing in it yet.
export const hasContent = (id, data) => ({
  services: data.services.length, experience: data.experience.length, education: data.education.length,
  certifications: data.certifications.length, learning: data.learning.length, github: data.repos.length,
}[id] ?? true);

export const SECTIONS = {
  services: Services, process: Process, about: About, skills: Skills, projects: Projects, experience: Experience, education: Education,
  certifications: Certifications, learning: Learning, github: Repositories, resume: Resume, contact: Contact,
};
