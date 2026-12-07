/** Calendar helpers. The portal runs in Danish browsers, so local time is Danish time. */
export const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const weekday = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - weekday);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** ISO 8601 week number, as Danish calendars show it. */
export function weekNumber(date: Date): number {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const minutes = (startIso: string, endIso: string) =>
  Math.round(
    (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000,
  );

/** A driving lesson ("lektion") is 45 minutes; a 90-minute booking is two lessons. */
export const lessonUnits = (startIso: string, endIso: string) =>
  Math.floor(minutes(startIso, endIso) / 45);
