import { Role } from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BookingError, BookingErrorCode } from '../bookings/booking-errors';
import type { Page } from '../common/pagination';
import type { StudentsQuery } from './students.query';

export interface InstructorView {
  id: string;
  firstName: string;
  lastName: string;
  bookingSlug: string | null;
  /** Gear types the instructor has open driving slots in, within the next 92 days. */
  transmissions: string[];
}

export interface StudentRow {
  id: string;
  firstName: string;
  lastName: string;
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

export interface Overview {
  students: { active: number; inactive: number };
  instructors: number;
  next7Days: {
    drivingSlots: number;
    drivingBooked: number;
    occupancyPct: number;
  };
  last30Days: {
    completed: number;
    noShows: number;
    cancelledByStudent: number;
    cancelledBySchool: number;
  };
  evaluations: { total: number; last30Days: number };
  studentsFinishedDriving: number;
}

export interface StudentProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  licenseCategory: string | null;
  drivingLessonsGoal: number | null;
  theoryLessonsGoal: number | null;
  startDate: string | null;
  /** Newest first, at most 100 (no unbounded lists, DB19). */
  lessons: {
    bookingId: string;
    lessonId: string;
    type: string;
    startsAt: string;
    endsAt: string;
    lessonStatus: string;
    bookingStatus: string;
    transmission: string | null;
    location: string | null;
    instructorNote: string | null;
    instructor: { id: string; firstName: string; lastName: string };
  }[];
}

/** Read models for the booking portal's instructor picker and the admin overview (ADR-035). */
@Injectable()
export class StaffService {
  constructor(private readonly dataSource: DataSource) {}

  async instructors(): Promise<InstructorView[]> {
    const rows: {
      id: string;
      first_name: string;
      last_name: string;
      booking_slug: string | null;
      transmissions: string[] | null;
    }[] = await this.dataSource.query(
      `SELECT u.id, u.first_name, u.last_name, u.booking_slug,
              (SELECT array_agg(DISTINCT g ORDER BY g)
                 FROM lessons l
                 CROSS JOIN LATERAL unnest(CASE WHEN l.transmission = 'both'
                                                THEN ARRAY['manual', 'automatic']
                                                ELSE ARRAY[l.transmission::text] END) AS g
                WHERE l.instructor_id = u.id AND l.type = 'driving' AND l.status = 'scheduled'
                  AND l.starts_at > now() AND l.starts_at < now() + interval '92 days') AS transmissions
         FROM users u
        WHERE u.role = $1 AND u.is_active
        ORDER BY u.first_name, u.last_name`,
      [Role.Instructor],
    );
    return rows.map((r) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      bookingSlug: r.booking_slug,
      transmissions: r.transmissions ?? [],
    }));
  }

  /**
   * Students with their progress, read from the student_progress view. One page at a time with a
   * parameterised search (ILIKE with escaped wildcards), like every other list (DB19).
   */
  async students(
    query: StudentsQuery,
    user?: AuthUser,
  ): Promise<Page<StudentRow>> {
    // "Mine elever": students with at least one lesson (any status) with this instructor.
    const mineOf = query.mine && user ? user.id : null;
    const search = query.search
      ? `%${query.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
      : null;
    const active = query.status === 'all' ? null : query.status === 'active';
    const rows: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      phone: string | null;
      is_active: boolean;
      driving_completed: number;
      driving_lessons_goal: number;
      theory_completed: number;
      theory_lessons_goal: number;
      upcoming: number;
      no_shows: number;
    }[] = await this.dataSource.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active,
              p.driving_completed, p.driving_lessons_goal, p.theory_completed, p.theory_lessons_goal,
              p.upcoming, p.no_shows
         FROM users u JOIN student_progress p ON p.student_id = u.id
        WHERE ($1::boolean IS NULL OR u.is_active = $1)
          AND ($2::text IS NULL
               OR u.first_name || ' ' || u.last_name ILIKE $2
               OR u.email ILIKE $2
               OR u.phone ILIKE $2)
          AND ($5::uuid IS NULL OR EXISTS (
                SELECT 1 FROM bookings b JOIN lessons l ON l.id = b.lesson_id
                 WHERE b.student_id = u.id AND l.instructor_id = $5))
        ORDER BY u.first_name, u.last_name, u.id
        LIMIT $3 OFFSET $4`,
      [active, search, query.limit + 1, (query.page - 1) * query.limit, mineOf],
    );
    const items = rows.slice(0, query.limit).map((r) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      phone: r.phone,
      isActive: r.is_active,
      drivingCompleted: r.driving_completed,
      drivingGoal: r.driving_lessons_goal,
      theoryCompleted: r.theory_completed,
      theoryGoal: r.theory_lessons_goal,
      upcoming: r.upcoming,
      noShows: r.no_shows,
    }));
    return {
      items,
      page: query.page,
      limit: query.limit,
      hasMore: rows.length > query.limit,
    };
  }

  /**
   * One student's profile for instructors and admins: contact details, study plan and the newest 100
   * lessons with status, instructor and the instructor's note. Progress, evaluations and AI summaries
   * come from their own endpoints. Students never reach this (RolesGuard); inactive students are
   * shown, so the history stays readable.
   */
  async studentProfile(studentId: string): Promise<StudentProfile> {
    const [u]: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      phone: string | null;
      is_active: boolean;
      license_category: string | null;
      driving_lessons_goal: number | null;
      theory_lessons_goal: number | null;
      start_date: string | null;
    }[] = await this.dataSource.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active,
              sp.license_category, sp.driving_lessons_goal, sp.theory_lessons_goal,
              to_char(sp.start_date, 'YYYY-MM-DD') AS start_date
         FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.id = $1 AND u.role = $2`,
      [studentId, Role.Student],
    );
    if (!u) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const lessons: {
      booking_id: string;
      lesson_id: string;
      type: string;
      starts_at: Date;
      ends_at: Date;
      lesson_status: string;
      booking_status: string;
      transmission: string | null;
      location: string | null;
      instructor_note: string | null;
      instructor_id: string;
      first_name: string;
      last_name: string;
    }[] = await this.dataSource.query(
      `SELECT b.id AS booking_id, l.id AS lesson_id, l.type, l.starts_at, l.ends_at,
              l.status AS lesson_status, b.status AS booking_status, b.transmission, l.location,
              b.instructor_note, l.instructor_id, i.first_name, i.last_name
         FROM bookings b
         JOIN lessons l ON l.id = b.lesson_id
         JOIN users i ON i.id = l.instructor_id
        WHERE b.student_id = $1
        ORDER BY l.starts_at DESC
        LIMIT 100`,
      [studentId],
    );
    return {
      id: u.id,
      firstName: u.first_name,
      lastName: u.last_name,
      email: u.email,
      phone: u.phone,
      isActive: u.is_active,
      licenseCategory: u.license_category,
      drivingLessonsGoal: u.driving_lessons_goal,
      theoryLessonsGoal: u.theory_lessons_goal,
      startDate: u.start_date,
      lessons: lessons.map((l) => ({
        bookingId: l.booking_id,
        lessonId: l.lesson_id,
        type: l.type,
        startsAt: l.starts_at.toISOString(),
        endsAt: l.ends_at.toISOString(),
        lessonStatus: l.lesson_status,
        bookingStatus: l.booking_status,
        transmission: l.transmission,
        location: l.location,
        instructorNote: l.instructor_note,
        instructor: {
          id: l.instructor_id,
          firstName: l.first_name,
          lastName: l.last_name,
        },
      })),
    };
  }

  /**
   * The dashboard figures in ONE statement: every sub-select reads the same snapshot, so the numbers
   * add up even while bookings are being made (READ COMMITTED gives one snapshot per statement).
   */
  async overview(): Promise<Overview> {
    const [r]: Record<string, number>[] = await this.dataSource.query(`
      SELECT
        (SELECT count(*) FROM users WHERE role = 'student' AND is_active)::int AS students_active,
        (SELECT count(*) FROM users WHERE role = 'student' AND NOT is_active)::int AS students_inactive,
        (SELECT count(*) FROM users WHERE role = 'instructor' AND is_active)::int AS instructors,
        (SELECT count(*) FROM lessons WHERE type = 'driving' AND status = 'scheduled'
            AND starts_at >= now() AND starts_at < now() + interval '7 days')::int AS slots_7d,
        (SELECT count(*) FROM lessons l JOIN bookings b ON b.lesson_id = l.id AND b.status = 'booked'
          WHERE l.type = 'driving' AND l.status = 'scheduled'
            AND l.starts_at >= now() AND l.starts_at < now() + interval '7 days')::int AS booked_7d,
        (SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
          WHERE b.status = 'completed' AND l.starts_at >= now() - interval '30 days')::int AS completed_30d,
        (SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
          WHERE b.status = 'no_show' AND l.starts_at >= now() - interval '30 days')::int AS no_shows_30d,
        (SELECT count(*) FROM bookings b JOIN lessons l ON l.id = b.lesson_id
          WHERE b.status = 'cancelled' AND l.status <> 'cancelled'
            AND b.cancelled_at >= now() - interval '30 days')::int AS cancelled_student_30d,
        (SELECT count(*) FROM lessons
          WHERE status = 'cancelled' AND updated_at >= now() - interval '30 days')::int AS cancelled_school_30d,
        (SELECT count(*) FROM lesson_evaluations)::int AS evaluations,
        (SELECT count(*) FROM lesson_evaluations WHERE created_at >= now() - interval '30 days')::int AS evaluations_30d,
        (SELECT count(*) FROM student_progress
          WHERE driving_lessons_goal > 0 AND driving_completed >= driving_lessons_goal)::int AS finished_driving`);
    return {
      students: { active: r.students_active, inactive: r.students_inactive },
      instructors: r.instructors,
      next7Days: {
        drivingSlots: r.slots_7d,
        drivingBooked: r.booked_7d,
        occupancyPct: r.slots_7d
          ? Math.round((100 * r.booked_7d) / r.slots_7d)
          : 0,
      },
      last30Days: {
        completed: r.completed_30d,
        noShows: r.no_shows_30d,
        cancelledByStudent: r.cancelled_student_30d,
        cancelledBySchool: r.cancelled_school_30d,
      },
      evaluations: { total: r.evaluations, last30Days: r.evaluations_30d },
      studentsFinishedDriving: r.finished_driving,
    };
  }
}
