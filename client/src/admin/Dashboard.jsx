import { Link } from 'react-router-dom';
import { ArrowRight, Award, Briefcase, CheckCircle2, Circle, EyeOff, FileText, FolderKanban, Inbox, Mail, Plus, UserRound, Wrench } from 'lucide-react';
import { Alert, EmptyState, Skeleton, useLoad } from './ui.jsx';

const DAYS = 14;

// One series, one colour. Hover or focus a day to read its value; a table is offered to screen readers.
function Activity({ dates }) {
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (DAYS - 1 - i));
    const key = date.toDateString();
    return { key, label: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), count: dates.filter((d) => new Date(d).toDateString() === key).length };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <section className="card">
      <h2 className="font-bold">Enquiries, last {DAYS} days</h2>
      <p className="text-sm text-ink/60">{total} received</p>
      {!total && <p className="mt-6 text-sm text-ink/55">New enquiries from your contact form will be charted here.</p>}
      <div className="mt-6 flex h-36 items-end gap-0.5 border-b border-ink/15" aria-hidden="true">
        {days.map((d) => (
          <div key={d.key} tabIndex={-1} className="group relative flex h-full flex-1 items-end justify-center">
            <span className="pointer-events-none absolute -top-5 z-10 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-bg opacity-0 transition group-hover:opacity-100">{d.label}: {d.count}</span>
            <span className="w-full max-w-6 rounded-t bg-accent transition group-hover:opacity-75" style={{ height: d.count ? `${(d.count / max) * 100}%` : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink/55" aria-hidden="true"><span>{days[0].label}</span><span>Today</span></div>
      <table className="sr-only"><caption>Enquiries per day</caption><tbody>{days.map((d) => <tr key={d.key}><th>{d.label}</th><td>{d.count}</td></tr>)}</tbody></table>
    </section>
  );
}

function Categories({ data }) {
  const rows = [['Full-stack', data.fullstack], ['Data science', data.datascience], ['Machine learning', data.ml]];
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section className="card">
      <h2 className="font-bold">Projects by category</h2>
      <p className="text-sm text-ink/60">{data.total} in total, hidden ones included</p>
      <ul className="mt-6 space-y-5">
        {rows.map(([label, n]) => (
          <li key={label}>
            <p className="mb-1.5 flex justify-between text-sm"><span>{label}</span><b>{n}</b></p>
            <div className="h-2.5 rounded-r bg-ink/5"><div className="h-full rounded-r bg-accent" style={{ width: `${(n / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Checklist({ items }) {
  const done = items.filter((i) => i.done).length;
  const percent = Math.round((done / items.length) * 100);
  return (
    <section className="card">
      <div className="flex items-center justify-between"><h2 className="font-bold">Website completeness</h2><b className="text-accent">{percent}%</b></div>
      <div className="mt-3 h-2 rounded-full bg-accent/15" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Website completeness">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${percent}%` }} />
      </div>
      <ul className="mt-4 space-y-1">
        {[...items].sort((a, b) => Number(a.done) - Number(b.done)).map((item) => {
          const body = (
            <>
              {item.done ? <CheckCircle2 size={18} className="shrink-0 text-green-600" /> : <Circle size={18} className="shrink-0 text-ink/30" />}
              <span className={`flex-1 ${item.done ? 'text-ink/45 line-through' : ''}`}>{item.label}{!item.done && !item.to && <small className="block text-ink/50">Add SMTP settings to server/.env</small>}</span>
              {!item.done && item.to && <ArrowRight size={15} className="text-accent" />}
            </>
          );
          const className = 'flex min-h-10 items-center gap-3 rounded-lg px-2 text-sm';
          return <li key={item.id}>{item.to && !item.done ? <Link to={`/admin/${item.to}`} className={`${className} hover:bg-ink/5`}>{body}</Link> : <div className={className}>{body}</div>}</li>;
        })}
      </ul>
    </section>
  );
}

const ACTIONS = [
  ['Add project', Plus, 'projects?new=1'], ['Add skill', Wrench, 'skills?new=1'],
  ['Edit hero', UserRound, 'settings/hero'], ['Update resume', FileText, 'settings/resume'], ['Read enquiries', Mail, 'messages'],
];

export default function Dashboard({ name }) {
  const { data, error } = useLoad('/admin/stats');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-ink p-6 text-bg sm:p-8">
        <p className="text-sm text-bg/65">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{greeting}{name ? `, ${name}` : ''}</h1>
        <p className="mt-1 text-sm text-bg/70">{data ? (data.unread ? `You have ${data.unread} unread ${data.unread === 1 ? 'enquiry' : 'enquiries'}.` : 'You are up to date with your enquiries.') : 'Loading your website…'}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {ACTIONS.map(([label, Icon, to]) => <Link key={label} to={`/admin/${to}`} className="btn !min-h-10 border border-bg/20 !px-4 hover:bg-bg hover:text-ink"><Icon size={15} />{label}</Link>)}
        </div>
      </section>
      <Alert error={error} />
      {!data && !error && <Skeleton />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            {[['Projects', data.total, FolderKanban, 'projects'], ['Skills', data.skills, Wrench, 'skills'], ['Experience', data.experience, Briefcase, 'experience'],
              ['Certifications', data.certifications, Award, 'certifications'], ['Enquiries', data.messages, Inbox, 'messages'], ['Hidden projects', data.hidden, EyeOff, 'projects']].map(([label, value, Icon, to]) => (
              <Link key={label} to={`/admin/${to}`} className="card card-hover flex items-center gap-3 !p-4">
                <span className="rounded-xl bg-accent/10 p-2.5 text-accent"><Icon size={20} /></span>
                <span><span className="block font-display text-2xl font-extrabold leading-tight">{value}</span><span className="text-xs text-ink/60">{label}</span></span>
              </Link>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              <div className="grid gap-5 lg:grid-cols-2"><Activity dates={data.activity} /><Categories data={data} /></div>
              <section>
                <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Recent enquiries</h2><Link to="/admin/messages" className="text-sm font-semibold text-accent">View all</Link></div>
                {!data.recent.length ? <EmptyState icon={Inbox} title="No enquiries yet">Messages from your contact form will appear here.</EmptyState> : (
                  <div className="card divide-y divide-ink/10 !p-0">
                    {data.recent.map((m) => (
                      <Link key={m.id} to="/admin/messages" className="flex items-center gap-3 p-4 hover:bg-ink/5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 font-bold text-accent">{m.name.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm ${m.read ? '' : 'font-bold'}`}>{m.subject}</span>
                          <span className="block truncate text-xs text-ink/55">{m.name} · {new Date(m.createdAt).toLocaleDateString()}</span>
                        </span>
                        {!m.read && <span className="chip !bg-accent/10 !text-accent">New</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
            <Checklist items={data.checklist} />
          </div>
        </>
      )}
    </div>
  );
}
