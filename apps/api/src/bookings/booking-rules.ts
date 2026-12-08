import {
  isWithinStudentBookingHours,
  LessonType,
} from '@campus-booking/shared';
import { BookingError, BookingErrorCode } from './booking-errors';

/**
 * Provisional booking rules read from the environment (ADR-018).
 * Injected as a plain object so the service can be tested without ConfigModule.
 */
export const BOOKING_RULES = Symbol('BOOKING_RULES');

export interface BookingRules {
  /** A booking can only be cancelled until this many hours before the lesson starts. */
  cancellationHours: number;
  /** Max active, future driving lessons per student. */
  maxActiveDriving: number;
}

/**
 * Students book driving lessons themselves only from 08:00 to 17:00 Danish time (STUDENT_BOOKING_HOURS).
 * One function, used by the Postgres, MongoDB and Neo4j booking paths, so all three apply the same rule.
 */
export function assertStudentBookingHours(type: string, startsAt: Date): void {
  if (type === LessonType.Driving && !isWithinStudentBookingHours(startsAt)) {
    throw new BookingError(
      BookingErrorCode.OutsideStudentHours,
      'Students can book driving lessons starting from 08:00 to 17:00',
    );
  }
}
