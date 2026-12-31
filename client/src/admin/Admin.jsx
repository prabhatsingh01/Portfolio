import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Award, BookOpen, Briefcase, Code2, ExternalLink, FolderKanban, Footprints, GraduationCap, Inbox, LayoutDashboard, LogOut, Menu, RefreshCw, Search, Settings2, Sparkles, UserCog, Wrench, X } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import Auth, { PasswordInput } from './Auth.jsx';
import Dashboard from './Dashboard.jsx';
import Resource, { Editor } from './Resource.jsx';
import { Alert, EmptyState, FeedbackProvider, Skeleton, Title, useFeedback, useLoad } from './ui.jsx';
import { api } from '../lib/api.js';

const ICONS = { services: Sparkles, projects: FolderKanban, skills: Wrench, experience: Briefcase, education: GraduationCap, certifications: Award, learning: BookOpen, timeline: Footprints };
const HINTS = {
  text: 'Headings, buttons and form labels. Clear a box to restore the original wording.',
  hero: 'The first thing visitors see.',
  about: 'Your two areas of interest.',
  layout: 'Choose which sections show, what appears in the menu, and their order.',
  brand: 'Logo, favicon and colours for the whole website.',
  seo: 'How your site appears in search results and shared links.',
  resume: 'Upload a PDF to replace the printable online resume download.',
  social: 'Your profile links.',
};

function SettingsPage({ schema }) {
  const { key } = useParams();
  const def = schema[key];
  const { data, error } = useLoad(`/admin/settings/${key}`);
  if (!def) return <p>Unknown page.</p>;
  return (
    <>
      <Title hint={HINTS[key]}>{def.label}</Title>
      <Alert error={error} />
      {!data && !error && <Skeleton />}
      {data && <Editor key={key} fields={def.fields} initial={data} onSave={(v) => api(`/admin/settings/${key}`, { method: 'PUT', body: v })} />}
    </>
  );
}

function Messages() {
  const { data, error, setError, reload } = useLoad('/admin/messages');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const { toast, confirm } = useFeedback();
  const patch = (id, body) => api(`/admin/messages/${id}`, { method: 'PATCH', body }).then(reload).catch((e) => setError(e.message));
  const rows = (data || []).filter((m) => (filter === 'all' || (filter === 'unread' ? !m.read : m.replyStatus === filter))
    && `${m.name} ${m.email} ${m.subject} ${m.message}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <Title>Enquiries</Title>
      <Alert error={error} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input className="input sm:max-w-xs" type="search" placeholder="Search messages" aria-label="Search messages" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input sm:max-w-xs" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
          <option value="all">All</option><option value="unread">Unread</option><option value="pending">Awaiting reply</option><option value="replied">Replied</option><option value="no_reply_needed">No reply needed</option>
        </select>
      </div>
      {!data && !error && <Skeleton />}
      {data && !rows.length && <EmptyState icon={Inbox} title="No messages found">Messages from your contact form appear here.</EmptyState>}
      <ul className="space-y-2">
        {rows.map((m) => (
          <li key={m.id} className="card !p-0">
            <button className="w-full p-4 text-left" aria-expanded={openId === m.id}
              onClick={() => { setOpenId(openId === m.id ? null : m.id); if (!m.read) patch(m.id, { read: true }); }}>
              <p className={m.read ? '' : 'font-bold'}>{!m.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent" />}{m.subject}</p>
              <p className="text-xs text-ink/55">{m.name} · {m.email} · {new Date(m.createdAt).toLocaleString()} · {m.replyStatus.replace(/_/g, ' ')}</p>
            </button>
            {openId === m.id && (
              <div className="border-t border-ink/10 p-4">
                <p className="whitespace-pre-wrap text-sm leading-6">{m.message}</p>
                <p className="mt-3 text-xs text-ink/55">Email notification: {m.emailStatus.replace(/_/g, ' ')}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a className="btn-primary" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>Reply by email</a>
                  <select className="input !w-auto" value={m.replyStatus} onChange={(e) => patch(m.id, { replyStatus: e.target.value })} aria-label="Reply status">
                    <option value="pending">Awaiting reply</option><option value="replied">Replied</option><option value="no_reply_needed">No reply needed</option>
                  </select>
                  <button className="btn-ghost" onClick={() => patch(m.id, { read: !m.read })}>Mark {m.read ? 'unread' : 'read'}</button>
                  <button className="btn-ghost text-red-600" onClick={async () => {
                    if (!(await confirm({ title: 'Delete this message?', text: 'It will be removed permanently.' }))) return;
                    api(`/admin/messages/${m.id}`, { method: 'DELETE' }).then(() => { toast('Message deleted.'); return reload(); }).catch((e) => setError(e.message));
                  }}>Delete</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function GitHubRepos() {
  const { data, error, setError, reload } = useLoad('/admin/github');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function run(action, message) {
    setBusy(true); setNotice(''); setError('');
    try { await action(); await reload(); setNotice(message); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  return (
    <>
      <Title actions={<button className="btn-primary" disabled={busy} onClick={() => run(() => api('/admin/github/refresh', { method: 'POST' }), 'Repositories refreshed.')}><RefreshCw size={16} />Refresh from GitHub</button>}>GitHub repositories</Title>
      <p className="mb-4 text-sm text-ink/60">Only repositories you tick appear in the website’s GitHub section. “Create case study” adds a hidden project you can edit and publish.</p>
      <Alert error={error} notice={notice} />
      {data && !data.length && <p className="card text-sm text-ink/60">Nothing synced yet. Choose “Refresh from GitHub”.</p>}
      <ul className="space-y-2">
        {(data || []).map((r) => (
          <li key={r.id} className="card flex flex-wrap items-center gap-3 !p-3">
            <label className="flex min-w-0 flex-1 basis-60 items-start gap-3">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={r.selected} disabled={busy} onChange={(e) => run(() => api(`/admin/github/${r.id}`, { method: 'PATCH', body: { selected: e.target.checked } }), 'Selection saved.')} />
              <span className="min-w-0">
                <span className="block font-semibold">{r.name}</span>
                <span className="block truncate text-xs text-ink/55">{r.description || 'No description'}</span>
                <span className="block text-xs text-ink/55">{r.language || 'Unknown language'} · ★ {r.stars} · {r.forks} forks</span>
              </span>
            </label>
            <a className="icon-btn" href={r.url} target="_blank" rel="noreferrer" aria-label={`Open ${r.name}`}><ExternalLink size={15} /></a>
            <button className="btn-ghost" disabled={busy} onClick={() => run(() => api(`/admin/github/${r.id}/import`, { method: 'POST' }), `Hidden project created for ${r.name}. Edit it under Projects.`)}>Create case study</button>
          </li>
        ))}
      </ul>
    </>
  );
}

function AccountForm({ title, path, success, onDone, children }) {
  const [state, setState] = useState({ error: '', notice: '' });
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const result = await api(path, { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      form.reset();
      setState({ error: '', notice: success });
      onDone?.(result);
    } catch (e) { setState({ error: e.message, notice: '' }); }
  }
  return (
    <form onSubmit={submit} className="card max-w-md space-y-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <Alert {...state} />
      {children}
      <PasswordInput label="Current password" name="current" required autoComplete="current-password" />
      <button className="btn-primary">{title}</button>
    </form>
  );
}

function Account({ email }) {
  const [current, setCurrent] = useState(email);
  return (
    <>
      <Title>Account</Title>
      <p className="mb-4 text-sm text-ink/60">Signed in as {current}</p>
      <div className="space-y-6">
        <AccountForm title="Change password" path="/auth/password" success="Password changed. Other sessions were signed out.">
          <PasswordInput label="New password (10+ characters)" name="next" required minLength={10} autoComplete="new-password" />
        </AccountForm>
        <AccountForm title="Change email" path="/auth/email" success="Email changed. Use it to sign in from now on." onDone={(r) => setCurrent(r.email)}>
          <label className="block"><span className="label">New email</span><input className="input" type="email" name="email" required autoComplete="email" /></label>
        </AccountForm>
      </div>
    </>
  );
}

function Shell({ admin, onLogout }) {
  const { data: schema, error } = useLoad('/admin/schema');
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const [unread, setUnread] = useState(0);
  const [name, setName] = useState('');
  const { pathname } = useLocation();
  const { canLeave } = useFeedback();
  useEffect(() => { setOpen(false); setFind(''); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { api('/admin/stats').then((s) => setUnread(s.unread)).catch(() => {}); }, [pathname]);
  useEffect(() => { api('/admin/settings/hero').then((h) => setName((h.name || '').split(' ')[0])).catch(() => {}); }, []);
  if (!schema) return <div className="mx-auto max-w-xl p-10"><Alert error={error} />{!error && <Skeleton />}</div>;

  const groups = [
    ['Overview', [['', 'Dashboard', LayoutDashboard], ['messages', 'Enquiries', Inbox], ['github', 'GitHub', Code2]]],
    ['Content', Object.entries(schema.resources).map(([k, v]) => [k, v.label, ICONS[k] || FolderKanban])],
    ['Pages & settings', Object.entries(schema.settings).map(([k, v]) => [`settings/${k}`, v.label, Settings2])],
    ['Security', [['account', 'Account', UserCog]]],
  ];
  const needle = find.trim().toLowerCase();
  const visible = groups.map(([title, items]) => [title, items.filter(([, label]) => label.toLowerCase().includes(needle))]).filter(([, items]) => items.length);
  const current = groups.flatMap(([, items]) => items).find(([to]) => pathname.replace(/\/$/, '') === `/admin${to ? `/${to}` : ''}`);
  const guard = (event) => { if (!canLeave()) event.preventDefault(); };

  return (
    <div className="lg:flex">
      {open && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-ink/10 bg-surface transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:translate-x-0 ${open ? 'translate-x-0 shadow-2xl' : '-translate-x-full invisible lg:visible'}`}>
        <div className="flex items-center gap-3 px-4 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent font-display font-extrabold text-white">{(name || 'A').slice(0, 1)}</span>
          <div className="min-w-0 flex-1"><p className="font-display font-bold leading-tight">Admin panel</p><p className="truncate text-xs text-ink/55">{admin.email}</p></div>
          <button className="icon-btn !h-9 !w-9 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={16} /></button>
        </div>
        <label className="relative mx-3 mb-3 block">
          <span className="sr-only">Find a page</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
          <input className="input !py-2 !pl-9" type="search" placeholder="Find a page" value={find} onChange={(e) => setFind(e.target.value)} />
        </label>
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Admin">
          {!visible.length && <p className="px-3 text-sm text-ink/55">No page found.</p>}
          {visible.map(([title, items]) => (
            <div key={title} className="mb-4">
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-widest text-ink/45">{title}</p>
              {items.map(([to, label, Icon]) => (
                <NavLink key={to} end to={`/admin/${to}`} onClick={guard} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent text-white shadow-sm' : 'text-ink/75 hover:bg-ink/5 hover:text-ink'}`}>
                  <Icon size={17} className="shrink-0" /><span className="flex-1">{label}</span>
                  {to === 'messages' && unread > 0 && <span className="rounded-full bg-red-600 px-2 text-xs font-bold leading-5 text-white">{unread}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-ink/10 p-3"><button className="btn-ghost w-full" onClick={() => canLeave() && onLogout()}><LogOut size={15} />Sign out</button></div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-ink/10 bg-bg/90 px-4 backdrop-blur sm:px-8">
          <button className="icon-btn !h-10 !w-10 lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-label="Open menu"><Menu size={18} /></button>
          <p className="min-w-0 flex-1 truncate text-sm"><Link to="/admin" onClick={guard} className="text-ink/50 hover:text-accent">Admin</Link><span className="mx-2 text-ink/30">/</span><b>{current?.[1] || 'Page'}</b></p>
          <Link to="/admin/messages" onClick={guard} className="icon-btn relative !h-10 !w-10" aria-label={`Enquiries, ${unread} unread`}>
            <Inbox size={17} />{unread > 0 && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-surface bg-red-600" />}
          </Link>
          <a className="btn-ghost !min-h-10 !px-3" href="/" target="_blank" rel="noreferrer"><ExternalLink size={15} /><span className="hidden sm:inline">View website</span></a>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-8">
          <Routes>
            <Route index element={<Dashboard name={name} />} />
            <Route path="messages" element={<Messages />} />
            <Route path="github" element={<GitHubRepos />} />
            <Route path="account" element={<Account email={admin.email} />} />
            <Route path="settings/:key" element={<SettingsPage schema={schema.settings} />} />
            {Object.entries(schema.resources).map(([key, def]) => <Route key={key} path={key} element={<Resource key={key} name={key} def={def} />} />)}
            <Route path="*" element={<EmptyState icon={Search} title="Page not found"><Link to="/admin" className="text-accent underline">Back to the dashboard</Link></EmptyState>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function Admin() {
  const [admin, setAdmin] = useState(undefined);
  useEffect(() => {
    document.title = 'Admin';
    api('/auth/me').then(setAdmin).catch(() => setAdmin(null));
  }, []);
  if (admin === undefined) return <p className="p-10 text-center">Loading…</p>;
  if (!admin) return <Auth onLogin={setAdmin} />;
  return (
    <MotionConfig reducedMotion="user">
      <FeedbackProvider>
        <Shell admin={admin} onLogout={() => api('/auth/logout', { method: 'POST' }).finally(() => setAdmin(null))} />
      </FeedbackProvider>
    </MotionConfig>
  );
}
