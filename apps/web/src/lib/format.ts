import { dayKey } from '@campus-booking/shared';
import { useState } from 'react';

export {
  dateTime,
  dayKey,
  dayLabel,
  gearLabel,
  time,
} from '@campus-booking/shared';
/** Groups items by Copenhagen calendar day, keeping their order. */
export function byDay<T>(items: T[], at: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = dayKey(at(item));
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()];
}

export const iso = (msFromNow: number) =>
  new Date(Date.now() + msFromNow).toISOString();
export const DAY = 24 * 60 * 60 * 1000;

/** "Now" fixed when the component mounts: render must be pure (react-hooks/purity). */
export function useNow(): number {
  const [now] = useState(() => Date.now());
  return now;
}
