import type {
  BookingStatus,
  LessonStatus,
  LessonType,
  GearOffer,
} from '@campus-booking/shared';

/** Response shapes (DTO pattern): what clients see, independent of the entities. */
export interface LessonView {
  id: string;
  type: LessonType;
  status: LessonStatus;
  startsAt: string;
  endsAt: string;
  capacity: number;
  bookedCount: number;
  seatsLeft: number;
  location: string | null;
  /** Manual, automatic or both for driving lessons, null for theory (ADR-035). */
  transmission: GearOffer | null;
  instructor: { id: string; firstName: string; lastName: string };
}

/** POST /api/lessons: the first lesson, how many were created (repeat) and who it was booked for. */
export interface CreatedLessonView extends LessonView {
  createdCount: number;
  bookedFor: { id: string; firstName: string; lastName: string } | null;
}

export interface ParticipantView {
  bookingId: string;
  status: BookingStatus;
  bookedAt: string;
  instructorNote: string | null;
  student: { id: string; firstName: string; lastName: string };
}

export interface CompletionResult {
  lessonId: string;
  completed: number;
  noShow: number;
}

export interface LessonCancellationResult {
  lessonId: string;
  cancelledBookings: number;
}

/** A lesson in the staff calendar, with who is on it (ADR-036). Postgres only: a product view. */
export interface CalendarLessonView extends LessonView {
  participants: {
    bookingId: string;
    status: BookingStatus;
    transmission: string | null;
    student: { id: string; firstName: string; lastName: string };
  }[];
}
