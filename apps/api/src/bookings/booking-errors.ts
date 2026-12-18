/**
 * Business-rule violations raised by the services (bookings, lessons, progress, AI).
 *
 * Services know nothing about HTTP (CLAUDE.md). BookingErrorFilter maps each code to a status code:
 * not found -> 404, not allowed -> 403, invalid input -> 400, AI down -> 503, the rest -> 409 Conflict.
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
  // Lessons (ADR-029)
  NotYourLesson: 'NOT_YOUR_LESSON',
  InstructorNotFound: 'INSTRUCTOR_NOT_FOUND',
  InstructorOverlap: 'INSTRUCTOR_OVERLAP',
  InvalidLesson: 'INVALID_LESSON',
  LessonNotCompletable: 'LESSON_NOT_COMPLETABLE',
  LessonNotCancellable: 'LESSON_NOT_CANCELLABLE',
  NoteNotAllowed: 'NOTE_NOT_ALLOWED',
  LessonHasBookings: 'LESSON_HAS_BOOKINGS',
  // Progress and AI (ADR-030)
  AiDisabled: 'AI_DISABLED',
  AiUnavailable: 'AI_UNAVAILABLE',
  NothingToSummarize: 'NOTHING_TO_SUMMARIZE',
  // Booking portal (ADR-035)
  OutsideStudentHours: 'OUTSIDE_STUDENT_HOURS',
  GearRequired: 'GEAR_REQUIRED',
  GearNotOffered: 'GEAR_NOT_OFFERED',
  // Evaluations, instructors and admin overview (ADR-035)
  EvaluationNotAllowed: 'EVALUATION_NOT_ALLOWED',
  InvalidEvaluation: 'INVALID_EVALUATION',
  AreaNotFound: 'AREA_NOT_FOUND',
  AreaCodeTaken: 'AREA_CODE_TAKEN',
  // Alternative databases (ADR-032)
  DatabaseNotConfigured: 'DATABASE_NOT_CONFIGURED',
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
