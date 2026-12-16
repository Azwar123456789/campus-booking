import type { BookingStatus, LessonType } from './domain';

/** What a booking list needs: the student's own bookings (GET /bookings) have this shape. */
interface ListedBooking {
  status: BookingStatus;
  lesson: { type: LessonType; startsAt: string };
}

export type BookingFilter = 'all' | LessonType;

export interface GroupedBookings<T> {
  /** Booked and not started yet: the next appointment first. */
  upcoming: T[];
  /** Completed, no-show, or booked but already started: the most recent first. */
  earlier: T[];
  /** Cancelled by the student or with the lesson: the most recent first. */
  cancelled: T[];
}

/**
 * The student's bookings in three groups, optionally only driving or only theory. One function for
 * the web portal and the mobile app, so both show exactly the same lists.
 */
export function groupBookings<T extends ListedBooking>(
  bookings: T[],
  now: number,
  filter: BookingFilter = 'all',
): GroupedBookings<T> {
  const shown = bookings.filter(
    (b) => filter === 'all' || b.lesson.type === filter,
  );
  const start = (b: T) => new Date(b.lesson.startsAt).getTime();
  const soonest = (a: T, b: T) => start(a) - start(b);
  const latest = (a: T, b: T) => start(b) - start(a);
  return {
    upcoming: shown
      .filter((b) => b.status === 'booked' && start(b) > now)
      .sort(soonest),
    earlier: shown
      .filter(
        (b) =>
          b.status !== 'cancelled' &&
          !(b.status === 'booked' && start(b) > now),
      )
      .sort(latest),
    cancelled: shown.filter((b) => b.status === 'cancelled').sort(latest),
  };
}
