// One form input per field type declared in server/src/schema.js.
import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, Bold, Code, Heading2, Link2, List, Plus, Trash2, Upload, X } from 'lucide-react';
import Markdown from '../components/Markdown.jsx';
import { api } from '../lib/api.js';

export const move = (list, index, step) => {
  const next = [...list];
  const target = index + step;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

function UploadButton({ accept, multiple, onUploaded, label = 'Upload' }) {
  const [state, setState] = useState({ busy: false, error: '' });
  async function pick(event) {
    const files = [...event.target.files];
    event.target.value = '';
    setState({ busy: true, error: '' });
    try {
      const urls = [];
      for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        urls.push((await api('/admin/upload', { method: 'POST', body: form })).url);
      }
      onUploaded(urls);
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  }
  return (
    <span>
      <label className="btn-ghost cursor-pointer focus-within:border-accent">
        <Upload size={16} />{state.busy ? 'Uploading…' : label}
        <input type="file" className="sr-only" accept={accept} multiple={multiple} onChange={pick} disabled={state.busy} />
      </label>
      {state.error && <span role="alert" className="mt-1 block text-sm text-red-600">{state.error}</span>}
    </span>
  );
}

const isImage = (url) => /\.(webp|png|jpe?g|gif|ico)$/i.test(url);

function FileInput({ field, value, onChange }) {
  const accept = field.accept || (field.type === 'file' ? 'image/*,application/pdf' : 'image/*');
  return (
    <div className="flex flex-wrap items-center gap-3">
      {value && (isImage(value)
        ? <img src={value} alt="" className="h-16 w-24 rounded-lg border border-ink/10 object-contain" />
        : <a href={value} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent underline">View current file</a>)}
      <UploadButton accept={accept} label={value ? 'Replace' : 'Upload'} onUploaded={([url]) => onChange(url)} />
      {value && <button type="button" className="icon-btn" onClick={() => onChange('')} aria-label={`Remove ${field.label}`}><X size={16} /></button>}
    </div>
  );
}

function Gallery({ value = [], onChange }) {
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-3">
        {value.map((url, i) => (
          <li key={url} className="w-32 rounded-lg border border-ink/10 p-1">
            <img src={url} alt={`Image ${i + 1}`} className="h-20 w-full object-contain" />
            <div className="flex justify-between">
              <button type="button" className="p-2" onClick={() => onChange(move(value, i, -1))} aria-label="Move earlier"><ArrowUp size={14} /></button>
              <button type="button" className="p-2 text-red-600" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove image"><Trash2 size={14} /></button>
              <button type="button" className="p-2" onClick={() => onChange(move(value, i, 1))} aria-label="Move later"><ArrowDown size={14} /></button>
            </div>
          </li>
        ))}
      </ul>
      <UploadButton accept="image/*" multiple label="Add images" onUploaded={(urls) => onChange([...value, ...urls])} />
    </div>
  );
}

function MarkdownEditor({ id, value, onChange }) {
  const [preview, setPreview] = useState(false);
  const insert = (before, after = '') => {
    const box = document.getElementById(id);
    const { selectionStart: a, selectionEnd: b } = box;
    onChange(value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b));
    requestAnimationFrame(() => { box.focus(); box.setSelectionRange(a + before.length, b + before.length); });
  };
  const tools = [['Heading', Heading2, '\n## '], ['Bold', Bold, '**', '**'], ['List', List, '\n- '], ['Link', Link2, '[', '](https://)'], ['Code block', Code, '\n```\n', '\n```\n']];
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {tools.map(([label, Icon, before, after]) => <button type="button" key={label} className="icon-btn !h-9 !w-9" aria-label={label} title={label} disabled={preview} onClick={() => insert(before, after)}><Icon size={15} /></button>)}
        <UploadButton accept="image/*" label="Image" onUploaded={([url]) => onChange(`${value}\n![image](${url})\n`)} />
        <button type="button" className="btn-ghost ml-auto" onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
      </div>
      {preview
        ? <div className="input min-h-64"><Markdown>{value}</Markdown></div>
        : <textarea id={id} className="input min-h-64 font-mono" value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

function SectionsInput({ value = [], onChange }) {
  const set = (i, patch) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <ul className="space-y-2">
      {value.map((s, i) => (
        <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-ink/10 p-2">
          <input className="input !w-44" value={s.label} onChange={(e) => set(i, { label: e.target.value })} aria-label={`Label for ${s.id}`} />
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.visible} onChange={(e) => set(i, { visible: e.target.checked })} />Show section</label>
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.inNav} onChange={(e) => set(i, { inNav: e.target.checked })} />In menu</label>
          <span className="ml-auto flex gap-1">
            <button type="button" className="icon-btn !h-9 !w-9" disabled={!i} onClick={() => onChange(move(value, i, -1))} aria-label={`Move ${s.label} up`}><ArrowUp size={14} /></button>
            <button type="button" className="icon-btn !h-9 !w-9" disabled={i === value.length - 1} onClick={() => onChange(move(value, i, 1))} aria-label={`Move ${s.label} down`}><ArrowDown size={14} /></button>
          </span>
        </li>
      ))}
    </ul>
  );
}

function LinksInput({ value = [], onChange }) {
  const set = (i, patch) => onChange(value.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      {value.map((l, i) => (
        <div key={i} className="flex flex-col gap-2 sm:flex-row">
          <input className="input" placeholder="Label" value={l.label} onChange={(e) => set(i, { label: e.target.value })} />
          <input className="input" placeholder="https://…" value={l.url} onChange={(e) => set(i, { url: e.target.value })} />
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove link"><Trash2 size={16} /></button>
        </div>
      ))}
      <button type="button" className="btn-ghost" onClick={() => onChange([...value, { label: '', url: '' }])}><Plus size={16} />Add link</button>
    </div>
  );
}

export function Field({ field, value, onChange }) {
  const id = useId();
  const { type } = field;
  const common = { id, className: 'input', required: field.required };
  let input;
  if (type === 'boolean') {
    return (
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
        <input type="checkbox" role="switch" className="peer sr-only" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-ink/20 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-accent peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40" />
        {field.label}
      </label>
    );
  }
  if (type === 'textarea') input = <textarea {...common} className="input min-h-24" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  else if (type === 'list') {
    // Kept as raw text while typing; the server splits it into items on save.
    input = <textarea {...common} className="input min-h-24" placeholder="One item per line" value={Array.isArray(value) ? value.join('\n') : value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  } else if (type === 'select') {
    input = <select {...common} value={value ?? field.default} onChange={(e) => onChange(e.target.value)}>{field.options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>;
  } else if (type === 'markdown') input = <MarkdownEditor id={id} value={value ?? ''} onChange={onChange} />;
  else if (type === 'image' || type === 'file') input = <FileInput field={field} value={value} onChange={onChange} />;
  else if (type === 'images') input = <Gallery value={value} onChange={onChange} />;
  else if (type === 'sections') input = <SectionsInput value={value} onChange={onChange} />;
  else if (type === 'links') input = <LinksInput value={value} onChange={onChange} />;
  else if (type === 'color') {
    input = (
      <div className="flex gap-2">
        <input type="color" className="h-11 w-14 rounded border border-ink/15" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} aria-label={`${field.label} picker`} />
        <input {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  } else {
    input = (
      <>
        <input {...common} type={type === 'number' || type === 'date' ? type : 'text'} value={value ?? ''} list={field.suggestions ? `${id}-list` : undefined} onChange={(e) => onChange(e.target.value)} />
        {field.suggestions && <datalist id={`${id}-list`}>{field.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      </>
    );
  }
  return (
    <div>
      <label className="label" htmlFor={id}>{field.label}{field.required && <span className="text-red-600"> *</span>}</label>
      {input}
      {field.help && <p className="mt-1 text-xs text-ink/55">{field.help}</p>}
    </div>
  );
}
