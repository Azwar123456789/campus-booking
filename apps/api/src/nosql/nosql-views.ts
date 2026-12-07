import type { BookingStatus } from '@campus-booking/shared';

/** Same response shape from Postgres, MongoDB and Neo4j, so the clients do not care which is used. */
export interface BookingView {
  id: string;
  lessonId: string;
  studentId: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

export interface StudentBookingView extends BookingView {
  lesson: { type: string; startsAt: string; endsAt: string; status: string };
}

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const DEFAULT_PERIOD_DAYS = 14;
