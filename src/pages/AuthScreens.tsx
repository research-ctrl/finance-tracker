import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../state/AuthContext';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-sidebar p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-sm font-bold text-white">RL</div>
          <div>
            <p className="text-base font-semibold text-white">Financial Tracker</p>
            <p className="text-xs text-slate-400">55m RoRo-LCT · project cash</p>
          </div>
        </div>
        <div className="card p-6">
          <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await signIn(email.trim(), password); }
    catch (ex) { setErr(ex instanceof Error ? ex.message : String(ex)); setBusy(false); }
  };

  return (
    <AuthShell title="Sign in" subtitle="Enter your admin credentials to continue.">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <span className="label">Email</span>
          <input type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <div>
          <span className="label">Password</span>
          <input type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthShell>
  );
}

export function Setup() {
  const { setupAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setErr('Password must be at least 8 characters.'); return; }
    if (password !== confirm) { setErr('Passwords do not match.'); return; }
    setBusy(true); setErr(null);
    try { await setupAdmin(email.trim(), password); }
    catch (ex) { setErr(ex instanceof Error ? ex.message : String(ex)); setBusy(false); }
  };

  return (
    <AuthShell title="Create the admin account" subtitle="This is a one-time setup. Only this single admin account can sign in.">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <span className="label">Admin email</span>
          <input type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <div>
          <span className="label">Password</span>
          <input type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <span className="label">Confirm password</span>
          <input type="password" autoComplete="new-password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create admin & sign in'}</button>
      </form>
    </AuthShell>
  );
}
