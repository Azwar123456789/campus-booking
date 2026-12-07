import type {
  BookingStatus,
  LessonStatus,
  LessonType,
  Role,
  Transmission,
} from '@campus-booking/shared';

/**
 * The document model (ADR-032, NoSQL lecture: "put related things together in one document").
 *
 * - `users` embeds the student profile (1:1, always read together).
 * - `lessons` embeds its bookings and a snapshot of the instructor's name. A lesson has at most
 *   `capacity` active bookings (max 40), so the array is bounded and the document stays small.
 *   One lesson = one document = one atomic unit: booking a seat is a single conditional update.
 * - `bookedCount` is denormalised (derived) data, kept correct because it changes in the same
 *   atomic update as the array. In Postgres the same number is computed with COUNT (3NF).
 * - `_id` keeps the Postgres UUID, so the same ids work in all three databases and in the JWT.
 */
export interface UserDocument {
  _id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  studentProfile?: {
    licenseCategory: string;
    drivingLessonsGoal: number;
    theoryLessonsGoal: number;
    startDate: string | null;
  };
  /** Bumped by every booking transaction; the write makes concurrent bookings by the same student conflict. */
  bookingVersion?: number;
}

export interface EmbeddedBooking {
  _id: string;
  studentId: string;
  student: { firstName: string; lastName: string };
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  instructorNote: string | null;
}

export interface LessonDocument {
  _id: string;
  type: LessonType;
  status: LessonStatus;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  location: string | null;
  transmission: Transmission | null;
  instructor: { _id: string; firstName: string; lastName: string };
  bookedCount: number;
  bookings: EmbeddedBooking[];
}

export interface AiSummaryDocument {
  _id: string;
  studentId: string;
  requestedBy: string;
  provider: string;
  model: string;
  summary: string;
  sourceLessonCount: number;
  createdAt: Date;
}

export const COLLECTIONS = {
  users: 'users',
  lessons: 'lessons',
  aiSummaries: 'ai_student_summaries',
} as const;
