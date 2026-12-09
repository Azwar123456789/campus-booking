/**
 * Domain value sets shared by api, web and mobile (ADR-006, ADR-015).
 * Same const-object pattern as `Role` (ADR-020).
 */
export const LessonType = {
  Driving: 'driving',
  Theory: 'theory',
} as const;
export type LessonType = (typeof LessonType)[keyof typeof LessonType];

export const LessonStatus = {
  Scheduled: 'scheduled',
  Completed: 'completed',
  Cancelled: 'cancelled',
} as const;
export type LessonStatus = (typeof LessonStatus)[keyof typeof LessonStatus];

/** Gear type the student drives in; stored on the booking (ADR-035). */
export const Transmission = {
  Manual: 'manual',
  Automatic: 'automatic',
} as const;
export type Transmission = (typeof Transmission)[keyof typeof Transmission];

/**
 * What a driving slot offers: one gear type or both (the instructor has both cars). A slot is one
 * booking (capacity 1), so booking it in one gear type also takes the time for the other.
 */
export const GearOffer = {
  Manual: 'manual',
  Automatic: 'automatic',
  Both: 'both',
} as const;
export type GearOffer = (typeof GearOffer)[keyof typeof GearOffer];

export function offersGear(
  offer: GearOffer | null,
  gear: Transmission,
): boolean {
  return offer === GearOffer.Both || offer === gear;
}

/**
 * Students book driving lessons themselves only when the lesson starts from 08:00 up to and
 * including 17:00 Danish time (owner's decision 2026-12-07). Instructors may open and book other times.
 */
export const STUDENT_BOOKING_HOURS = {
  firstStart: '08:00',
  lastStart: '17:00',
  timeZone: 'Europe/Copenhagen',
} as const;

/** "HH:MM" in Danish time, independent of the server's own time zone. */
export function danishTimeOfDay(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: STUDENT_BOOKING_HOURS.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function isWithinStudentBookingHours(startsAt: Date): boolean {
  const t = danishTimeOfDay(startsAt);
  return (
    t >= STUDENT_BOOKING_HOURS.firstStart &&
    t <= STUDENT_BOOKING_HOURS.lastStart
  );
}

/**
 * The five smileys an instructor gives per evaluation area (ADR-035). Stored as 1–5
 * (CHK_lesson_evaluation_scores_range); the labels are the school's own wording.
 */
export const EVALUATION_SCALE = [
  { score: 1, emoji: '😟', label: 'Kræver meget øvelse' },
  { score: 2, emoji: '🙁', label: 'Kræver yderligere øvelse' },
  { score: 3, emoji: '😐', label: 'Under udvikling' },
  { score: 4, emoji: '🙂', label: 'Godt' },
  { score: 5, emoji: '😃', label: 'Meget selvstændig' },
] as const;
export type EvaluationScore = (typeof EVALUATION_SCALE)[number]['score'];

export const BookingStatus = {
  Booked: 'booked',
  Cancelled: 'cancelled',
  Completed: 'completed',
  NoShow: 'no_show',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

/** Danish labels for a booking's status, used by the web portal and the mobile app. */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  booked: 'Booket',
  completed: 'Gennemført',
  no_show: 'Udeblevet',
  cancelled: 'Afbestilt',
};

/**
 * Hours before the start when a student can no longer cancel. The API's default for
 * BOOKING_CANCELLATION_HOURS (ADR-018); the API checks the rule, the clients only use it to explain it.
 */
export const DEFAULT_CANCELLATION_HOURS = 24;

/** True when the booking can no longer be cancelled by the student (the API has the final say). */
export function isPastCancellationDeadline(
  startsAt: string,
  now: number,
  hours: number = DEFAULT_CANCELLATION_HOURS,
): boolean {
  return new Date(startsAt).getTime() - now < hours * 60 * 60 * 1000;
}
