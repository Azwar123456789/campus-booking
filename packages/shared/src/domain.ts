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

/** Gear type of the car used for a driving lesson (ADR-035). Theory classes have none. */
export const Transmission = {
  Manual: 'manual',
  Automatic: 'automatic',
} as const;
export type Transmission = (typeof Transmission)[keyof typeof Transmission];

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
