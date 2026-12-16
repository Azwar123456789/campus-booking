/**
 * Danish date and time formatting, shared by the web portal and the mobile app. All times are shown
 * in Danish time, whatever time zone the device or server is in.
 */
const TZ = 'Europe/Copenhagen';

/** "onsdag 17. december" */
export const dayLabel = (iso: string): string =>
  new Date(iso).toLocaleDateString('da-DK', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

/** "Torsdag 10. december": only the first letter upper case, as at the start of a Danish sentence. */
export const capitalizeFirst = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** "09.00" */
export const time = (iso: string): string =>
  new Date(iso).toLocaleTimeString('da-DK', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
  });

export const dateTime = (iso: string): string =>
  `${dayLabel(iso)} kl. ${time(iso)}`;

/** "2026-12-17": the Danish calendar day, for grouping. */
export const dayKey = (iso: string): string =>
  new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });

export const gearLabel = (t: string | null): string =>
  t === 'automatic'
    ? 'Automatgear'
    : t === 'manual'
      ? 'Manuelt gear'
      : t === 'both'
        ? 'Manuelt og automatgear'
        : '';

/** Length of a lesson in whole minutes. */
export const minutes = (startIso: string, endIso: string): number =>
  Math.round(
    (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000,
  );

/** A driving lesson ("lektion") is 45 minutes; a 90-minute booking is two lessons (ADR-036). */
export const lessonUnits = (startIso: string, endIso: string): number =>
  Math.floor(minutes(startIso, endIso) / 45);

/**
 * "6 af 19", or "19 af 19 + 1 ekstra" once the goal is passed: extra lessons beyond the plan are not
 * an error in the count, so they are shown separately instead of as "20 af 19".
 */
export function progressText(done: number, goal: number): string {
  if (goal > 0 && done > goal)
    return `${goal} af ${goal} + ${done - goal} ekstra`;
  return `${done} af ${goal}`;
}
