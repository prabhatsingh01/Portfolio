import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../lib/api.js';

export function PasswordInput({ label, ...props }) {
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input {...props} id={id} className="input !pr-12" type={show ? 'text' : 'password'} maxLength={200} spellCheck={false} autoCapitalize="off" />
        <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink/55 hover:text-accent">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

const Frame = ({ title, error, notice, onSubmit, children }) => (
  <div className="flex min-h-screen items-center justify-center p-5">
    <form onSubmit={onSubmit} className="card w-full max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <div aria-live="polite">
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      </div>
      {children}
      <Link to="/" className="block text-center text-sm text-ink/60 hover:text-accent">Back to website</Link>
    </form>
  </div>
);

function useSubmit(action) {
  const [state, setState] = useState({ busy: false, error: '', notice: '' });
  async function submit(event) {
    event.preventDefault();
    setState({ busy: true, error: '', notice: '' });
    try {
      const notice = await action(Object.fromEntries(new FormData(event.currentTarget)));
      setState({ busy: false, error: '', notice: notice || '' });
    } catch (e) {
      setState({ busy: false, error: e.message, notice: '' });
    }
  }
  return { ...state, submit };
}

const LinkButton = ({ children, onClick }) => (
  <button type="button" className="block min-h-9 w-full text-center text-sm font-semibold text-accent" onClick={onClick}>{children}</button>
);

function SignIn({ onLogin, onForgot, message }) {
  const { busy, error, submit } = useSubmit(async (values) => onLogin(await api('/auth/login', { method: 'POST', body: values })));
  return (
    <Frame title="Admin sign in" error={error} notice={message} onSubmit={submit}>
      <label className="block"><span className="label">Email</span><input className="input" type="email" name="email" required autoComplete="username" /></label>
      <PasswordInput label="Password" name="password" required autoComplete="current-password" />
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <LinkButton onClick={onForgot}>Forgot password?</LinkButton>
    </Frame>
  );
}

function Forgot({ onBack }) {
  const { busy, error, notice, submit } = useSubmit(async (values) => {
    await api('/auth/forgot', { method: 'POST', body: values });
    return 'If that is the admin email, a reset link is on its way. It works for 30 minutes.';
  });
  return (
    <Frame title="Forgot password" error={error} notice={notice} onSubmit={submit}>
      <label className="block"><span className="label">Admin email</span><input className="input" type="email" name="email" required autoComplete="username" /></label>
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
      <p className="text-xs leading-5 text-ink/60">No email? If email sending is not set up, the link is printed in the server’s terminal, or run “npm run admin” on the server.</p>
      <LinkButton onClick={onBack}>Back to sign in</LinkButton>
    </Frame>
  );
}

function Reset({ token, onDone }) {
  const { busy, error, submit } = useSubmit(async ({ password, confirm }) => {
    if (password !== confirm) throw new Error('The two passwords do not match.');
    await api('/auth/reset', { method: 'POST', body: { token, password } });
    onDone('Password changed. Sign in with the new one.');
  });
  return (
    <Frame title="Choose a new password" error={error} onSubmit={submit}>
      <PasswordInput label="New password (10+ characters)" name="password" required minLength={10} autoComplete="new-password" />
      <PasswordInput label="Repeat new password" name="confirm" required minLength={10} autoComplete="new-password" />
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      <LinkButton onClick={() => onDone('')}>Back to sign in</LinkButton>
    </Frame>
  );
}

const tokenFromAddress = () => /^#reset=([0-9a-f]{64})$/.exec(window.location.hash)?.[1] || '';

export default function Auth({ onLogin }) {
  const [token, setToken] = useState(tokenFromAddress);
  const [forgot, setForgot] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const read = () => setToken(tokenFromAddress());
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  if (token) {
    return <Reset token={token} onDone={(text) => {
      window.history.replaceState(null, '', '/admin');
      setMessage(text);
      setToken('');
    }} />;
  }
  return forgot
    ? <Forgot onBack={() => setForgot(false)} />
    : <SignIn onLogin={onLogin} message={message} onForgot={() => setForgot(true)} />;
}
