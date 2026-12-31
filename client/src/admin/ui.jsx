import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { api } from '../lib/api.js';

export function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => api(path).then((d) => { setData(d); setError(''); }).catch((e) => {
    if (e.status === 401) window.location.assign('/admin');
    setError(e.message);
  }), [path]);
  useEffect(() => { setData(null); reload(); }, [reload]);
  return { data, setData, error, setError, reload };
}

const Feedback = createContext(null);
// toast(message, type), confirm(options) -> Promise<boolean>, and a shared "unsaved changes" flag.
export const useFeedback = () => useContext(Feedback);

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);
  const dirty = useRef(false);
  const nextId = useRef(0);
  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback((message, type = 'success') => {
    const id = ++nextId.current;
    setToasts((list) => [...list.slice(-2), { id, message, type }]);
    setTimeout(() => dismiss(id), type === 'error' ? 7000 : 3500);
  }, [dismiss]);
  const confirm = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), []);
  const canLeave = useCallback(() => {
    if (dirty.current && !window.confirm('You have unsaved changes. Leave without saving?')) return false;
    dirty.current = false;
    return true;
  }, []);
  const answer = (value) => { question.resolve(value); setQuestion(null); };

  return (
    <Feedback.Provider value={{ toast, confirm, canLeave, dirty }}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-50 flex flex-col items-end gap-2" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-ink/10 bg-surface p-3.5 text-sm shadow-xl">
              {t.type === 'error' ? <XCircle size={18} className="shrink-0 text-red-600" /> : <CheckCircle2 size={18} className="shrink-0 text-green-600" />}
              <p className="flex-1">{t.message}</p>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-ink/45 hover:text-ink"><X size={16} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {question && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={() => answer(false)} onKeyDown={(e) => e.key === 'Escape' && answer(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="card w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <span className="mb-3 inline-flex rounded-full bg-red-50 p-2.5 text-red-600"><AlertTriangle size={20} /></span>
            <h2 id="confirm-title" className="text-lg font-bold">{question.title}</h2>
            <p className="mt-1 text-sm text-ink/65">{question.text}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" autoFocus onClick={() => answer(false)}>Cancel</button>
              <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => answer(true)}>{question.action || 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </Feedback.Provider>
  );
}

export const Alert = ({ error, notice }) => (
  <div aria-live="polite">
    {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
  </div>
);

export const Title = ({ children, hint, actions }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {hint && <p className="mt-1 max-w-xl text-sm text-ink/60">{hint}</p>}
    </div>
    <div className="flex flex-wrap gap-2">{actions}</div>
  </div>
);

export const Skeleton = ({ rows = 4 }) => (
  <div className="space-y-2" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-ink/5" />)}
  </div>
);

export const EmptyState = ({ icon: Icon, title, children }) => (
  <div className="rounded-2xl border border-dashed border-ink/15 p-10 text-center">
    <span className="mb-3 inline-flex rounded-full bg-accent/10 p-3 text-accent"><Icon size={22} /></span>
    <p className="font-semibold">{title}</p>
    <div className="mt-1 text-sm text-ink/60">{children}</div>
  </div>
);
