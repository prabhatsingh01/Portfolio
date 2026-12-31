import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, GripVertical, Inbox, Pencil, Plus, Save, Search, Star, Trash2 } from 'lucide-react';
import { Field, move } from './fields.jsx';
import { Alert, EmptyState, Skeleton, Title, useFeedback, useLoad } from './ui.jsx';
import { api } from '../lib/api.js';

export function Editor({ fields, initial, onSave, onCancel, saveLabel = 'Save changes' }) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState({ busy: false, error: '' });
  const { toast, dirty, canLeave } = useFeedback();
  const form = useRef(null);
  const changed = JSON.stringify(values) !== JSON.stringify(saved);

  useEffect(() => { dirty.current = changed; }, [changed, dirty]);
  useEffect(() => () => { dirty.current = false; }, [dirty]);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); form.current?.requestSubmit(); }
    };
    const onUnload = (e) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onUnload); };
  }, [dirty]);

  async function submit(event) {
    event.preventDefault();
    if (state.busy) return;
    setState({ busy: true, error: '' });
    try {
      const result = (await onSave(values)) || values;
      setValues(result); setSaved(result);
      dirty.current = false;
      setState({ busy: false, error: '' });
      toast('Saved. The website is updated.');
    } catch (e) {
      setState({ busy: false, error: e.message });
      toast(e.message, 'error');
    }
  }
  return (
    <form ref={form} onSubmit={submit} className="card max-w-3xl space-y-5">
      {fields.filter((f) => !f.showFor || f.showFor.includes(values.category)).map((f) => (
        <Field key={f.name} field={f} value={values[f.name]} onChange={(v) => setValues((old) => ({ ...old, [f.name]: v }))} />
      ))}
      <div className="sticky bottom-0 -mx-5 rounded-b-2xl border-t border-ink/10 bg-surface px-5 pt-4 sm:-mx-6 sm:px-6">
        <Alert error={state.error} />
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <button className="btn-primary" disabled={state.busy}><Save size={16} />{state.busy ? 'Saving…' : saveLabel}</button>
          {onCancel && <button type="button" className="btn-ghost" onClick={() => canLeave() && onCancel()}>Close</button>}
          <span className={`ml-auto text-xs ${changed ? 'font-semibold text-amber-700' : 'text-ink/45'}`}>{changed ? '● Unsaved changes' : 'Ctrl + S saves'}</span>
        </div>
      </div>
    </form>
  );
}

const Action = ({ label, icon: Icon, className = '', iconProps, ...props }) => (
  <button type="button" className={`icon-btn !h-10 !w-10 ${className}`} aria-label={label} title={label} {...props}><Icon size={16} {...iconProps} /></button>
);

export default function Resource({ name, def }) {
  const { data, setData, error, setError, reload } = useLoad(`/admin/content/${name}`);
  const { toast, confirm, canLeave } = useFeedback();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [dragged, setDragged] = useState(null);
  const sortable = def.fields.some((f) => f.name === 'order');
  const filterField = def.fields.find((f) => f.name === 'category') || def.fields.find((f) => f.name === 'status');
  const filterOptions = filterField?.options || [...new Set((data || []).map((r) => r[filterField?.name]).filter(Boolean))].map((v) => [v, v]);
  const rows = (data || []).filter((r) => (!filter || r[filterField.name] === filter) && JSON.stringify(Object.values(r)).toLowerCase().includes(query.toLowerCase()));
  const canSort = sortable && !query && !filter;
  const blank = Object.fromEntries(def.fields.map((f) => [f.name, f.default ?? (['list', 'images'].includes(f.type) ? [] : f.type === 'boolean' ? false : '')]));

  // Dashboard shortcuts open a blank form through "?new=1".
  useEffect(() => {
    if (params.get('new')) { setEditing(blank); setParams({}, { replace: true }); }
  }, [params]);

  const attempt = async (action, message) => {
    try { await action(); await reload(); if (message) toast(message); } catch (e) { setError(e.message); toast(e.message, 'error'); }
  };
  const update = (row, patch, message) => attempt(() => api(`/admin/content/${name}/${row.id}`, { method: 'PUT', body: patch }), message);
  const save = async (values) => {
    const creating = !values.id;
    const result = await api(`/admin/content/${name}${creating ? '' : `/${values.id}`}`, { method: creating ? 'POST' : 'PUT', body: values });
    await reload();
    return result;
  };
  const saveOrder = (next) => {
    setData(next);
    attempt(() => api(`/admin/content/${name}/reorder`, { method: 'PUT', body: { ids: next.map((r) => r.id) } }), 'Order saved.');
  };
  const drop = (target) => {
    if (dragged === null || dragged === target) return;
    const next = [...data];
    next.splice(target, 0, ...next.splice(dragged, 1));
    setDragged(null);
    saveOrder(next);
  };
  const remove = async (row) => {
    if (await confirm({ title: 'Delete this item?', text: `"${row[def.titleField]}" will be removed for good. To take it off the website but keep it, hide it instead.` })) {
      attempt(() => api(`/admin/content/${name}/${row.id}`, { method: 'DELETE' }), 'Deleted.');
    }
  };

  if (editing) {
    return (
      <>
        <button className="mb-3 inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-accent" onClick={() => canLeave() && setEditing(null)}><ArrowLeft size={15} />Back to {def.label}</button>
        <Title>{editing.id ? `Edit: ${editing[def.titleField]}` : `New item in ${def.label}`}</Title>
        <Editor key={editing.id || 'new'} fields={def.fields} initial={editing} onSave={async (v) => { const r = await save(v); setEditing(r); return r; }} onCancel={() => setEditing(null)} />
      </>
    );
  }
  return (
    <>
      <Title hint={canSort ? 'Drag rows or use the arrows to change the order on the website.' : undefined}
        actions={<button className="btn-primary" onClick={() => setEditing(blank)}><Plus size={16} />Add new</button>}>{def.label}</Title>
      <Alert error={error} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative sm:w-72">
          <span className="sr-only">Search</span>
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" />
          <input className="input !pl-10" type="search" placeholder={`Search ${def.label.toLowerCase()}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {filterField && (
          <select className="input sm:w-56" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
            <option value="">All</option>
            {filterOptions.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        )}
        {data && <p className="text-sm text-ink/55 sm:ml-auto">{rows.length} of {data.length}</p>}
      </div>
      {!data && !error && <Skeleton />}
      {data && !rows.length && <EmptyState icon={Inbox} title={data.length ? 'Nothing matches your search' : 'Nothing here yet'}>{data.length ? 'Try a different word or filter.' : 'Choose “Add new” to create the first one.'}</EmptyState>}
      <ul className="space-y-2">
        {rows.map((row) => {
          const index = data.indexOf(row);
          const image = row.image;
          return (
            <li key={row.id} draggable={canSort} onDragStart={() => setDragged(index)} onDragEnd={() => setDragged(null)}
              onDragOver={(e) => canSort && e.preventDefault()} onDrop={(e) => { e.preventDefault(); drop(index); }}
              className={`card flex flex-wrap items-center gap-3 !p-3 transition hover:border-accent/40 ${dragged === index ? 'opacity-40' : ''} ${row.published ? '' : 'border-dashed'}`}>
              {canSort && <GripVertical size={18} className="hidden shrink-0 cursor-grab text-ink/30 sm:block" aria-hidden="true" />}
              {image && <img src={image} alt="" className="h-12 w-16 shrink-0 rounded-lg border border-ink/10 object-cover object-top" />}
              <button type="button" className="min-w-0 flex-1 basis-48 text-left" onClick={() => setEditing(row)}>
                <span className="block truncate font-semibold hover:text-accent">{row[def.titleField]}</span>
                <span className="block truncate text-xs text-ink/55">
                  {[filterField?.options?.find(([v]) => v === row[filterField.name])?.[1] ?? row.category, row.level, row.company, row.institution, row.provider, row.period].filter(Boolean).join(' · ')}
                  {!row.published && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">Hidden</span>}
                </span>
              </button>
              <div className="ml-auto flex flex-wrap gap-1">
                {canSort && (
                  <>
                    <Action label="Move up" icon={ArrowUp} disabled={!index} onClick={() => saveOrder(move(data, index, -1))} />
                    <Action label="Move down" icon={ArrowDown} disabled={index === data.length - 1} onClick={() => saveOrder(move(data, index, 1))} />
                  </>
                )}
                {name === 'projects' && <Action label={row.featured ? 'Remove from featured' : 'Mark as featured'} icon={Star} className={row.featured ? 'text-accent' : ''} iconProps={{ fill: row.featured ? 'currentColor' : 'none' }} onClick={() => update(row, { featured: !row.featured }, row.featured ? 'No longer featured.' : 'Marked as featured.')} />}
                <Action label={row.published ? 'Hide from website' : 'Show on website'} icon={row.published ? Eye : EyeOff} onClick={() => update(row, { published: !row.published }, row.published ? 'Hidden from the website.' : 'Now visible on the website.')} />
                <Action label="Edit" icon={Pencil} onClick={() => setEditing(row)} />
                <Action label="Delete" icon={Trash2} className="text-red-600" onClick={() => remove(row)} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
