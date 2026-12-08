import type {
  AiSummaryDocument,
  LessonDocument,
  UserDocument,
} from '../nosql/mongo/mongo-documents';
import type { SourceData } from './extract';

/**
 * Step 4a "Transform data for MongoDB": compose documents, embed related data, denormalise where
 * useful (Introduction s. 27). Pure function, so it is unit-tested without any database.
 */
export function toMongoDocuments(src: SourceData): {
  users: UserDocument[];
  lessons: LessonDocument[];
  summaries: AiSummaryDocument[];
} {
  const users: UserDocument[] = src.users.map((u) => ({
    _id: u.id,
    email: u.email,
    role: u.role,
    firstName: u.first_name,
    lastName: u.last_name,
    phone: u.phone,
    isActive: u.is_active,
    ...(u.role === 'student' && u.driving_lessons_goal !== null
      ? {
          studentProfile: {
            licenseCategory: u.license_category ?? 'B',
            drivingLessonsGoal: u.driving_lessons_goal,
            theoryLessonsGoal: u.theory_lessons_goal ?? 0,
            startDate: u.start_date,
          },
        }
      : {}),
  }));
  const byId = new Map(src.users.map((u) => [u.id, u]));
  const bookingsByLesson = new Map<string, SourceData['bookings']>();
  for (const b of src.bookings) {
    const list = bookingsByLesson.get(b.lesson_id) ?? [];
    list.push(b);
    bookingsByLesson.set(b.lesson_id, list);
  }
  const lessons: LessonDocument[] = src.lessons.map((l) => {
    const instructor = byId.get(l.instructor_id);
    const bookings = (bookingsByLesson.get(l.id) ?? []).map((b) => {
      const student = byId.get(b.student_id);
      return {
        _id: b.id,
        studentId: b.student_id,
        student: {
          firstName: student?.first_name ?? '',
          lastName: student?.last_name ?? '',
        },
        status: b.status,
        bookedAt: b.booked_at,
        cancelledAt: b.cancelled_at,
        instructorNote: b.instructor_note,
      };
    });
    return {
      _id: l.id,
      type: l.type,
      status: l.status,
      startsAt: l.starts_at,
      endsAt: l.ends_at,
      capacity: l.capacity,
      location: l.location,
      transmission: l.transmission,
      instructor: {
        _id: l.instructor_id,
        firstName: instructor?.first_name ?? '',
        lastName: instructor?.last_name ?? '',
      },
      // Derived field, recomputed from the source on every run.
      bookedCount: bookings.filter((b) => b.status === 'booked').length,
      bookings,
    };
  });
  const summaries: AiSummaryDocument[] = src.summaries.map((s) => ({
    _id: s.id,
    studentId: s.student_id,
    requestedBy: s.requested_by,
    provider: s.provider,
    model: s.model,
    summary: s.summary,
    sourceLessonCount: s.source_lesson_count,
    createdAt: s.created_at,
  }));
  return { users, lessons, summaries };
}

/** Step 4b "Transform data for Neo4j": identify nodes and relationships, map the graph. */
export function toGraph(src: SourceData) {
  const label = {
    admin: 'Admin',
    instructor: 'Instructor',
    student: 'Student',
  } as const;
  const nodesByLabel: Record<
    'Admin' | 'Instructor' | 'Student',
    Record<string, unknown>[]
  > = {
    Admin: [],
    Instructor: [],
    Student: [],
  };
  for (const u of src.users) {
    nodesByLabel[label[u.role]].push({
      id: u.id,
      email: u.email,
      firstName: u.first_name,
      lastName: u.last_name,
      phone: u.phone,
      isActive: u.is_active,
      // 1:1 profile → properties on the student node, not a separate node (Graph s. 32).
      licenseCategory: u.license_category,
      drivingLessonsGoal: u.driving_lessons_goal,
      theoryLessonsGoal: u.theory_lessons_goal,
      startDate: u.start_date,
    });
  }
  const lessons = src.lessons.map((l) => ({
    id: l.id,
    instructorId: l.instructor_id,
    type: l.type,
    status: l.status,
    startsAt: l.starts_at.toISOString(),
    endsAt: l.ends_at.toISOString(),
    capacity: l.capacity,
    location: l.location,
    transmission: l.transmission,
  }));
  const bookings = src.bookings.map((b) => ({
    id: b.id,
    lessonId: b.lesson_id,
    studentId: b.student_id,
    status: b.status,
    bookedAt: b.booked_at.toISOString(),
    cancelledAt: b.cancelled_at ? b.cancelled_at.toISOString() : null,
    instructorNote: b.instructor_note,
  }));
  const summaries = src.summaries.map((s) => ({
    id: s.id,
    studentId: s.student_id,
    requestedBy: s.requested_by,
    provider: s.provider,
    model: s.model,
    summary: s.summary,
    sourceLessonCount: s.source_lesson_count,
    createdAt: s.created_at.toISOString(),
  }));
  return { nodesByLabel, lessons, bookings, summaries };
}
