import type { DataSource } from 'typeorm';

/** Rows as they come out of Postgres (step 2 "Extract data", Introduction s. 27). */
export interface SourceUser {
  id: string;
  email: string;
  role: 'admin' | 'instructor' | 'student';
  first_name: string;
  last_name: string;
  phone: string | null;
  is_active: boolean;
  license_category: string | null;
  driving_lessons_goal: number | null;
  theory_lessons_goal: number | null;
  start_date: string | null;
}
export interface SourceLesson {
  id: string;
  type: 'driving' | 'theory';
  status: 'scheduled' | 'completed' | 'cancelled';
  starts_at: Date;
  ends_at: Date;
  capacity: number;
  location: string | null;
  transmission: 'manual' | 'automatic' | 'both' | null;
  instructor_id: string;
}
export interface SourceBooking {
  id: string;
  lesson_id: string;
  student_id: string;
  status: 'booked' | 'cancelled' | 'completed' | 'no_show';
  booked_at: Date;
  cancelled_at: Date | null;
  instructor_note: string | null;
}
export interface SourceSummary {
  id: string;
  student_id: string;
  requested_by: string;
  provider: string;
  model: string;
  summary: string;
  source_lesson_count: number;
  created_at: Date;
}
export interface SourceData {
  users: SourceUser[];
  lessons: SourceLesson[];
  bookings: SourceBooking[];
  summaries: SourceSummary[];
}

/**
 * Reads everything in ONE read-only REPEATABLE READ transaction, so the four queries see the same
 * snapshot: no booking can point to a lesson that appeared after the lessons were read.
 * Runs as campus_readonly (least privilege: the migrator cannot change the source).
 */
export async function extractFromPostgres(
  source: DataSource,
): Promise<SourceData> {
  return source.transaction('REPEATABLE READ', async (m) => {
    await m.query('SET TRANSACTION READ ONLY');
    const users: SourceUser[] = await m.query(
      `SELECT u.id, u.email, u.role, u.first_name, u.last_name, u.phone, u.is_active,
              sp.license_category, sp.driving_lessons_goal, sp.theory_lessons_goal,
              to_char(sp.start_date, 'YYYY-MM-DD') AS start_date
         FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
        ORDER BY u.id`,
    );
    const lessons: SourceLesson[] = await m.query(
      `SELECT id, type, status, starts_at, ends_at, capacity, location, transmission, instructor_id
         FROM lessons ORDER BY id`,
    );
    const bookings: SourceBooking[] = await m.query(
      `SELECT id, lesson_id, student_id, status, booked_at, cancelled_at, instructor_note
         FROM bookings ORDER BY id`,
    );
    const summaries: SourceSummary[] = await m.query(
      `SELECT id, student_id, requested_by, provider, model, summary, source_lesson_count, created_at
         FROM ai_student_summaries ORDER BY id`,
    );
    return { users, lessons, bookings, summaries };
  });
}
