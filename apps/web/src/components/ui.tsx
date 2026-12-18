'use client';

import { progressText } from '@campus-booking/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const SCALE = [
  { score: 1, emoji: '😟', label: 'Kræver meget øvelse' },
  { score: 2, emoji: '🙁', label: 'Kræver yderligere øvelse' },
  { score: 3, emoji: '😐', label: 'Under udvikling' },
  { score: 4, emoji: '🙂', label: 'Godt' },
  { score: 5, emoji: '😃', label: 'Meget selvstændig' },
] as const;

/** The school's own logo from campuskoreskole.dk (480×320), so the portal looks like the website. */
const LOGO =
  'https://campuskoreskole.dk/wp-content/uploads/2026/12/campus-koreskole-logo-480.webp';

export function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-3 font-semibold tracking-tight text-navy"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- external logo, no image optimisation needed */}
      <img
        src={LOGO}
        alt="Campus Køreskole"
        width={72}
        height={48}
        className="h-12 w-auto"
      />
      <span className="leading-tight font-display">
        Campus Køreskole
        <span className="block text-xs font-normal text-muted">Booking</span>
      </span>
    </Link>
  );
}

export function Card({
  title,
  action,
  children,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && (
            <h2 className="text-lg font-semibold text-navy">{title}</h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  const styles = {
    primary: 'bg-cta text-navy hover:bg-cta-dark',
    secondary: 'border border-navy/20 bg-white text-navy hover:bg-brand-light',
    danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
  }[variant];
  return (
    <button
      {...props}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${styles} ${className}`}
    />
  );
}

export function Notice({
  kind,
  children,
}: {
  kind: 'error' | 'ok';
  children: ReactNode;
}) {
  if (!children) return null;
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`rounded-md px-3 py-2 text-sm ${
        kind === 'error'
          ? 'bg-red-50 text-red-800'
          : 'bg-emerald-50 text-emerald-800'
      }`}
    >
      {children}
    </p>
  );
}

export function ProgressBar({
  label,
  done,
  goal,
}: {
  label: string;
  done: number;
  goal: number;
}) {
  const pct = goal > 0 ? Math.min(100, Math.round((100 * done) / goal)) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">{progressText(done, goal)}</span>
      </div>
      <div
        className="h-2.5 rounded-full bg-surface"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-2.5 rounded-full bg-brand"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Smiley({
  score,
  size = 'text-xl',
}: {
  score: number;
  size?: string;
}) {
  const s = SCALE.find((x) => x.score === score);
  return (
    <span className={size} title={s?.label} aria-label={s?.label}>
      {s?.emoji ?? '–'}
    </span>
  );
}

export function SmileyPicker({
  value,
  onChange,
  name,
}: {
  value: number | undefined;
  onChange: (score: number) => void;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-1">
      {SCALE.map((s) => (
        <button
          key={s.score}
          type="button"
          role="radio"
          aria-checked={value === s.score}
          title={s.label}
          onClick={() => onChange(s.score)}
          className={`rounded-md px-1.5 py-0.5 text-2xl transition ${
            value === s.score
              ? 'bg-brand-light ring-2 ring-brand'
              : 'opacity-60 hover:opacity-100'
          }`}
        >
          {s.emoji}
        </button>
      ))}
    </div>
  );
}

export const input =
  'w-full rounded-md border border-line bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-light';
