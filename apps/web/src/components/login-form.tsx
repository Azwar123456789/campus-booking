'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { api, errorText } from '../lib/api';
import {
  homeFor,
  rememberInstructor,
  saveSession,
  type SessionUser,
} from '../lib/session';
import { Brand, Button, input, Notice } from './ui';

/** Student login and staff login share the form; the API refuses the wrong portal with a plain 401. */
export function LoginForm({ portal }: { portal: 'student' | 'staff' }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    rememberInstructor(params.get('korelaerer') ?? params.get('instructor'));
  }, [params]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{
        accessToken: string;
        expiresIn: number;
        user: SessionUser;
      }>('/auth/login', { method: 'POST', body: { email, password, portal } });
      saveSession(result);
      router.replace(homeFor(result.user.role));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-navy px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-4 rounded-xl border border-line bg-white p-6 shadow-sm"
      >
        <Brand />
        <h1 className="text-xl font-semibold">
          {portal === 'student' ? 'Elevlogin' : 'Medarbejderlogin'}
        </h1>
        <label className="block space-y-1 text-sm">
          <span>E-mail</span>
          <input
            className={input}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Adgangskode</span>
          <span className="relative block">
            <input
              className={`${input} pr-20`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-label={
                showPassword ? 'Skjul adgangskode' : 'Vis adgangskode'
              }
              className="absolute inset-y-0 right-2 my-auto h-7 rounded-full px-3 text-xs font-medium text-navy hover:bg-surface"
            >
              {showPassword ? 'Skjul' : 'Vis'}
            </button>
          </span>
        </label>
        <Notice kind="error">{error}</Notice>
        <Button className="w-full py-2" disabled={busy}>
          {busy ? 'Logger ind …' : 'Log ind'}
        </Button>
        <p className="text-center text-xs text-muted">
          {portal === 'student' ? (
            <Link className="underline" href="/personale">
              Er du kørelærer eller på kontoret?
            </Link>
          ) : (
            <Link className="underline" href="/">
              Er du elev?
            </Link>
          )}
        </p>
      </form>
    </div>
  );
}
