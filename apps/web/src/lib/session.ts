'use client';

import { useMemo, useSyncExternalStore } from 'react';

export type Role = 'admin' | 'instructor' | 'student';
export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}
export interface Session {
  accessToken: string;
  expiresAt: number;
  user: SessionUser;
}

const KEY = 'campus-booking.session';
const INSTRUCTOR_KEY = 'campus-booking.preferred-instructor';
const EVENT = 'campus-booking.session-changed';

/**
 * The JWT lives in sessionStorage: gone when the tab closes, and never sent automatically like a
 * cookie, so no CSRF. The price is that a script injected into the page could read it; React escapes
 * all output and the page loads no third-party scripts. An httpOnly cookie is the next step (P2).
 */
export function saveSession(result: {
  accessToken: string;
  expiresIn: number;
  user: SessionUser;
}): void {
  const session: Session = {
    accessToken: result.accessToken,
    expiresAt: Date.now() + result.expiresIn * 1000,
    user: result.user,
  };
  sessionStorage.setItem(KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession(): void {
  sessionStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    return session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** `undefined` while rendering on the server (unknown yet), `null` when logged out. */
export function useSession(): Session | null | undefined {
  const raw = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(KEY) ?? '',
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : readSession()), [raw]);
}

/** "Book køretid" under an instructor on campuskoreskole.dk links to ?korelaerer=<slug>. */
export function rememberInstructor(slug: string | null): void {
  if (slug && /^[a-z0-9-]{1,50}$/.test(slug)) {
    sessionStorage.setItem(INSTRUCTOR_KEY, slug);
  }
}

export function preferredInstructor(): string | null {
  return sessionStorage.getItem(INSTRUCTOR_KEY);
}

export function homeFor(role: Role): string {
  return role === 'student'
    ? '/elev'
    : role === 'instructor'
      ? '/korelaerer'
      : '/admin';
}
