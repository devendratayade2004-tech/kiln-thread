import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loading, supabase, useAuth } from '../lib';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';
const titles: Record<Mode, string> = { login: 'Log in', signup: 'Create account', forgot: 'Send reset link', reset: 'Save new password' };

export default function Auth({ mode }: { mode: Mode }) {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState(() => new URLSearchParams(location.hash.slice(1)).get('error_description') ?? '');
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (session && (mode === 'login' || mode === 'signup')) return <Navigate to="/app" replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    setBusy(true); setMessage('');
    const { error } =
      mode === 'login' ? await supabase.auth.signInWithPassword({ email, password })
      : mode === 'signup' ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/app` } })
      : mode === 'forgot' ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` })
      : await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage(error.message);
    else if (mode === 'signup') setMessage('Check your email to verify your account.');
    else if (mode === 'forgot') setMessage('If that account exists, a reset link is on its way.');
    else if (mode === 'reset') navigate('/app');
  }

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/app` } });
    if (error) setMessage(error.message);
  };

  if (mode === 'reset' && !session) return <p className="p-8 text-center">This reset link is invalid or expired. <Link to="/forgot">Request a new one</Link></p>;

  return (
    <main className="card mx-auto mt-12 max-w-sm space-y-3">
      <h1 className="text-2xl font-bold">{titles[mode]}</h1>
      <form onSubmit={submit} className="space-y-3">
        {mode !== 'reset' && <input name="email" type="email" placeholder="Email" aria-label="Email" required />}
        {mode !== 'forgot' && <input name="password" type="password" placeholder="Password (8+ characters)" aria-label="Password" minLength={mode === 'login' ? undefined : 8} required />}
        <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : titles[mode]}</button>
      </form>
      {(mode === 'login' || mode === 'signup') && <button className="card w-full" onClick={google}>Continue with Google</button>}
      <p role="alert">{message}</p>
      <p className="flex justify-between text-sm"><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link><Link to="/forgot">Forgot password</Link></p>
    </main>
  );
}
