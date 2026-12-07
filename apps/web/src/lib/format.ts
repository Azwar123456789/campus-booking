import { useState } from 'react';

const TZ = 'Europe/Copenhagen';

export const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('da-DK', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('da-DK', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
  });

export const dateTime = (iso: string) => `${dayLabel(iso)} kl. ${time(iso)}`;

export const dayKey = (iso: string) =>
  new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });

/** Groups items by Copenhagen calendar day, keeping their order. */
export function byDay<T>(items: T[], at: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = dayKey(at(item));
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()];
}

export const gearLabel = (t: string | null) =>
  t === 'automatic'
    ? 'Automatgear'
    : t === 'manual'
      ? 'Manuelt gear'
      : t === 'both'
        ? 'Manuelt og automatgear'
        : '';

export const iso = (msFromNow: number) =>
  new Date(Date.now() + msFromNow).toISOString();
export const DAY = 24 * 60 * 60 * 1000;

/** "Now" fixed when the component mounts: render must be pure (react-hooks/purity). */
export function useNow(): number {
  const [now] = useState(() => Date.now());
  return now;
}
