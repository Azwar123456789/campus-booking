import { Role } from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BookingError, BookingErrorCode } from '../bookings/booking-errors';

export interface ProgressView {
  studentId: string;
  driving: { completed: number; goal: number };
  theory: { completed: number; goal: number };
  noShows: number;
  upcoming: number;
}

/** Reads the `student_progress` view (migration LessonNotesProgressAi). Progress is never stored. */
@Injectable()
export class ProgressService {
  constructor(private readonly dataSource: DataSource) {}

  async forStudent(user: AuthUser, studentId: string): Promise<ProgressView> {
    // A student sees only their own progress; instructors and admins see everyone's.
    if (user.role === Role.Student && user.id !== studentId) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const rows: {
      student_id: string;
      driving_lessons_goal: number;
      theory_lessons_goal: number;
      driving_completed: number;
      theory_completed: number;
      no_shows: number;
      upcoming: number;
    }[] = await this.dataSource.query(
      `SELECT * FROM student_progress WHERE student_id = $1`,
      [studentId],
    );
    const row = rows[0];
    if (!row) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    return {
      studentId: row.student_id,
      driving: {
        completed: row.driving_completed,
        goal: row.driving_lessons_goal,
      },
      theory: {
        completed: row.theory_completed,
        goal: row.theory_lessons_goal,
      },
      noShows: row.no_shows,
      upcoming: row.upcoming,
    };
  }
}
