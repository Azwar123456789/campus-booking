/**
 * The REST API's response shapes and error texts, shared by the web portal and the mobile app so the
 * two clients cannot drift apart. The API builds these shapes in its own view mappers (lesson-views.ts).
 */
import type {
  BookingStatus,
  GearOffer,
  LessonStatus,
  LessonType,
  Transmission,
} from './domain';
import type { Role } from './roles';

export interface PersonName {
  id: string;
  firstName: string;
  lastName: string;
}

/** POST /api/auth/login */
export interface LoginResponse {
  accessToken: string;
  /** Seconds until the token expires (ADR-017). */
  expiresIn: number;
  user: PublicUser;
}

export interface PublicUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}

/** Every list endpoint is paginated (ADR-029). */
export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  hasMore: boolean;
}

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
  transmission: GearOffer | null;
  instructor: PersonName;
}

export interface Instructor extends PersonName {
  bookingSlug: string | null;
  transmissions: string[];
}

export interface Progress {
  studentId: string;
  driving: { completed: number; goal: number };
  theory: { completed: number; goal: number };
  noShows: number;
  upcoming: number;
}

export interface MyBooking {
  id: string;
  lessonId: string;
  status: BookingStatus;
  instructorNote: string | null;
  transmission: Transmission | null;
  lesson: {
    id: string;
    type: LessonType;
    instructorId: string;
    startsAt: string;
    endsAt: string;
    location: string | null;
    transmission: GearOffer | null;
    status: string;
  };
}

export interface Area {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Evaluation {
  bookingId: string;
  lessonId: string;
  startsAt: string;
  transmission: string | null;
  instructor: PersonName;
  comment: string | null;
  evaluatedAt: string;
  scores: { areaId: string; code: string; name: string; score: number }[];
}

export interface Participant {
  bookingId: string;
  status: BookingStatus;
  instructorNote: string | null;
  student: PersonName;
}

export interface CalendarLesson extends LessonView {
  participants: {
    bookingId: string;
    status: Exclude<BookingStatus, 'cancelled'>;
    transmission: Transmission | null;
    student: PersonName;
  }[];
}

/** GET /students (instructors and admins): one row per student, with progress from student_progress. */
export interface StudentRow extends PersonName {
  id: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  drivingCompleted: number;
  drivingGoal: number;
  theoryCompleted: number;
  theoryGoal: number;
  upcoming: number;
  noShows: number;
}

/** A lesson in a student's history (GET /students/:id/profile). */
export interface StudentLesson {
  bookingId: string;
  lessonId: string;
  type: LessonType;
  startsAt: string;
  endsAt: string;
  lessonStatus: LessonStatus;
  bookingStatus: BookingStatus;
  transmission: Transmission | null;
  location: string | null;
  instructorNote: string | null;
  instructor: PersonName & { id: string };
}

/** GET /students/:id/profile (instructors and admins). Newest 100 lessons. */
export interface StudentProfile extends PersonName {
  id: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  licenseCategory: string | null;
  drivingLessonsGoal: number | null;
  theoryLessonsGoal: number | null;
  startDate: string | null;
  lessons: StudentLesson[];
}

/** POST /lessons: the (first) new lesson, how many were created and who it was booked for. */
export interface CreatedLesson extends LessonView {
  createdCount: number;
  bookedFor: (PersonName & { id: string }) | null;
}

/** GET/POST /students/:id/ai-summaries: an AI summary of a student's progress, stored in the database. */
export interface AiSummary {
  id: string;
  studentId: string;
  summary: string;
  /** Which AI made it (ollama, openai, fake) and with which model: the origin is stored with the data. */
  provider: string;
  model: string;
  sourceLessonCount: number;
  createdAt: string;
}

/** Danish texts for the API's machine-readable error codes (BookingErrorCode). */
export const API_ERROR_MESSAGES: Record<string, string> = {
  LESSON_FULL: 'Tiden er desværre lige blevet booket af en anden.',
  ALREADY_BOOKED: 'Du har allerede booket denne tid.',
  STUDENT_OVERLAP: 'Du har allerede en anden lektion på det tidspunkt.',
  MAX_ACTIVE_DRIVING: 'Du har nået det maksimale antal kommende køretimer.',
  CANCELLATION_TOO_LATE:
    'Fristen for afbestilling er overskredet. Kontakt køreskolen.',
  LESSON_IN_PAST: 'Tiden er allerede startet.',
  LESSON_NOT_BOOKABLE: 'Tiden kan ikke længere bookes.',
  NOT_CANCELLABLE: 'Bookingen kan ikke afbestilles.',
  INSTRUCTOR_OVERLAP: 'Du har allerede en lektion i det tidsrum.',
  INVALID_LESSON: 'Tjek tidspunkt, varighed og geartype.',
  LESSON_NOT_COMPLETABLE: 'Lektionen kan først afsluttes, når den er startet.',
  LESSON_NOT_CANCELLABLE: 'Lektionen kan ikke aflyses.',
  EVALUATION_NOT_ALLOWED: 'Kun gennemførte køretimer kan evalueres.',
  INVALID_EVALUATION: 'Giv en smiley for hvert vurderingsområde.',
  AREA_CODE_TAKEN: 'Der findes allerede et område med den kode.',
  NOT_YOUR_LESSON: 'Det er ikke din lektion.',
  OUTSIDE_STUDENT_HOURS:
    'Elever kan selv booke køretider med start fra kl. 08.00 til 17.00.',
  GEAR_REQUIRED: 'Vælg manuelt eller automatisk gear.',
  GEAR_NOT_OFFERED: 'Tiden tilbydes ikke med den geartype.',
  LESSON_HAS_BOOKINGS:
    'Tiden er booket og kan ikke ændres. Aflys den, eller aftal det med eleven.',
  AI_DISABLED: 'AI-opsummeringer er slået fra på denne server.',
  AI_UNAVAILABLE: 'AI-tjenesten svarer ikke lige nu. Prøv igen senere.',
  NOTHING_TO_SUMMARIZE: 'Eleven har endnu ingen gennemførte lektioner.',
};

/** Message for an HTTP status without a known error code. */
export function fallbackErrorMessage(status: number): string {
  if (status === 401) return 'Forkert e-mail eller adgangskode.';
  if (status === 403) return 'Du har ikke adgang til dette.';
  return 'Noget gik galt. Prøv igen.';
}
