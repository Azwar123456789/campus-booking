import { Role } from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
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
  async students(query: StudentsQuery): Promise<Page<StudentRow>> {
    const search = query.search
      ? `%${query.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
      : null;
    const active = query.status === 'all' ? null : query.status === 'active';
    const rows: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      is_active: boolean;
      driving_completed: number;
      driving_lessons_goal: number;
      theory_completed: number;
      theory_lessons_goal: number;
      upcoming: number;
      no_shows: number;
    }[] = await this.dataSource.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.is_active,
              p.driving_completed, p.driving_lessons_goal, p.theory_completed, p.theory_lessons_goal,
              p.upcoming, p.no_shows
         FROM users u JOIN student_progress p ON p.student_id = u.id
        WHERE ($1::boolean IS NULL OR u.is_active = $1)
          AND ($2::text IS NULL
               OR u.first_name || ' ' || u.last_name ILIKE $2
               OR u.email ILIKE $2)
        ORDER BY u.first_name, u.last_name, u.id
        LIMIT $3 OFFSET $4`,
      [active, search, query.limit + 1, (query.page - 1) * query.limit],
    );
    const items = rows.slice(0, query.limit).map((r) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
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
