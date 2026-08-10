'use client';

import axios from 'axios';
import { usePathname } from 'next/navigation';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../lib/api';

function LoginScreen({ onLogin, error, loading }: { onLogin: (email: string, password: string) => void; error: string; loading: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onLogin(email, password); };
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}><div className="auth-mark">Q</div><p className="auth-kicker">QUALITY COMMAND</p><h1>Sign in to your workspace</h1><p className="auth-copy">Use your project account to inspect reviews, TNR tests, and quality signals.</p><label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" required /></label>{error && <p className="auth-error">{error}</p>}<button type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button></form></main>;
}

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const syncToken = () => { setToken(window.localStorage.getItem('quality_access_token')); setReady(true); };
    syncToken();
    window.addEventListener('storage', syncToken);
    return () => window.removeEventListener('storage', syncToken);
  }, [pathname]);

  const login = async (email: string, password: string) => {
    setLoading(true); setError('');
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login`, { email, password });
      window.localStorage.setItem('quality_access_token', response.data.token);
      window.localStorage.setItem('quality_user', JSON.stringify(response.data.user));
      setToken(response.data.token);
    } catch { setError('Invalid credentials or backend unavailable.'); }
    finally { setLoading(false); }
  };

  if (pathname === '/landing') return <>{children}</>;
  if (!ready) return <main className="auth-boot" aria-label="Checking session" />;
  if (!token) return <LoginScreen onLogin={login} error={error} loading={loading} />;
  return <>{children}</>;
}
