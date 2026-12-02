/**
 * Business-rule violations raised by the booking service.
 *
 * The service knows nothing about HTTP (CLAUDE.md). The controller layer maps each code to a
 * status code: NOT_FOUND -> 404, NOT_A_STUDENT -> 403, everything else -> 409 Conflict.
 */
export const BookingErrorCode = {
  StudentNotFound: 'STUDENT_NOT_FOUND',
  NotAStudent: 'NOT_A_STUDENT',
  LessonNotFound: 'LESSON_NOT_FOUND',
  BookingNotFound: 'BOOKING_NOT_FOUND',
  LessonNotBookable: 'LESSON_NOT_BOOKABLE',
  LessonInPast: 'LESSON_IN_PAST',
  LessonFull: 'LESSON_FULL',
  AlreadyBooked: 'ALREADY_BOOKED',
  StudentOverlap: 'STUDENT_OVERLAP',
  MaxActiveDriving: 'MAX_ACTIVE_DRIVING',
  NotCancellable: 'NOT_CANCELLABLE',
  CancellationTooLate: 'CANCELLATION_TOO_LATE',
} as const;
export type BookingErrorCode =
  (typeof BookingErrorCode)[keyof typeof BookingErrorCode];

export class BookingError extends Error {
  constructor(
    readonly code: BookingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BookingError';
  }
}
