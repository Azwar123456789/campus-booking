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

export const BookingStatus = {
  Booked: 'booked',
  Cancelled: 'cancelled',
  Completed: 'completed',
  NoShow: 'no_show',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];
