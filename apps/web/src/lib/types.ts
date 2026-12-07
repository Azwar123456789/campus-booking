export interface LessonView {
  id: string;
  type: 'driving' | 'theory';
  status: 'scheduled' | 'completed' | 'cancelled';
  startsAt: string;
  endsAt: string;
  capacity: number;
  bookedCount: number;
  seatsLeft: number;
  location: string | null;
  transmission: 'manual' | 'automatic' | 'both' | null;
  instructor: { id: string; firstName: string; lastName: string };
}
export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  hasMore: boolean;
}
export interface Instructor {
  id: string;
  firstName: string;
  lastName: string;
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
  status: 'booked' | 'cancelled' | 'completed' | 'no_show';
  instructorNote: string | null;
  transmission: 'manual' | 'automatic' | null;
  lesson: {
    id: string;
    type: 'driving' | 'theory';
    instructorId: string;
    startsAt: string;
    endsAt: string;
    location: string | null;
    transmission: 'manual' | 'automatic' | 'both' | null;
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
  instructor: { id: string; firstName: string; lastName: string };
  comment: string | null;
  evaluatedAt: string;
  scores: { areaId: string; code: string; name: string; score: number }[];
}
export interface Participant {
  bookingId: string;
  status: 'booked' | 'cancelled' | 'completed' | 'no_show';
  instructorNote: string | null;
  student: { id: string; firstName: string; lastName: string };
}
export interface CalendarLesson extends LessonView {
  participants: {
    bookingId: string;
    status: 'booked' | 'completed' | 'no_show';
    transmission: 'manual' | 'automatic' | null;
    student: { id: string; firstName: string; lastName: string };
  }[];
}
