import type {
  BookingStatus,
  LessonStatus,
  LessonType,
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
  instructor: { id: string; firstName: string; lastName: string };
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
