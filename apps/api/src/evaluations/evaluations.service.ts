import { LessonType, Role, BookingStatus } from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BookingError, BookingErrorCode } from '../bookings/booking-errors';
import { isPostgresError, PgError } from '../common/postgres-errors';
import {
  CreateAreaDto,
  EvaluateDto,
  UpdateAreaDto,
} from './dto/evaluation.dto';

export interface AreaView {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface EvaluationView {
  bookingId: string;
  lessonId: string;
  startsAt: string;
  transmission: string | null;
  instructor: { id: string; firstName: string; lastName: string };
  comment: string | null;
  evaluatedAt: string;
  scores: { areaId: string; code: string; name: string; score: number }[];
}

interface EvaluationRow {
  booking_id: string;
  lesson_id: string;
  starts_at: Date;
  transmission: string | null;
  instructor_id: string;
  first_name: string;
  last_name: string;
  comment: string | null;
  updated_at: Date;
  scores: EvaluationView['scores'];
}

/**
 * Smiley evaluations after driving lessons (ADR-035).
 *
 * An evaluation is not a completion or an approval: the booking must already be completed by the
 * instructor (POST /lessons/:id/completion). The two are kept apart on purpose, because the official
 * module plan needs its own approval later (docs/PRODUCT_REQUIREMENTS.md, section 8).
 */
@Injectable()
export class EvaluationsService {
  constructor(private readonly dataSource: DataSource) {}

  async areas(includeInactive: boolean): Promise<AreaView[]> {
    const rows: {
      id: string;
      code: string;
      name: string;
      sort_order: number;
      is_active: boolean;
    }[] = await this.dataSource.query(
      `SELECT id, code, name, sort_order, is_active FROM evaluation_areas
        WHERE $1 OR is_active ORDER BY sort_order, code`,
      [includeInactive],
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      sortOrder: r.sort_order,
      isActive: r.is_active,
    }));
  }

  async createArea(dto: CreateAreaDto): Promise<AreaView> {
    try {
      const [row]: { id: string; sort_order: number }[] =
        await this.dataSource.query(
          `INSERT INTO evaluation_areas (code, name, sort_order)
           VALUES ($1, $2, (SELECT coalesce(max(sort_order), 0) + 1 FROM evaluation_areas))
           RETURNING id, sort_order`,
          [dto.code, dto.name.trim()],
        );
      return {
        id: row.id,
        code: dto.code,
        name: dto.name.trim(),
        sortOrder: row.sort_order,
        isActive: true,
      };
    } catch (error) {
      if (isPostgresError(error, PgError.UniqueViolation)) {
        throw new BookingError(
          BookingErrorCode.AreaCodeTaken,
          `An area with code ${dto.code} already exists`,
        );
      }
      throw error;
    }
  }

  async updateArea(id: string, dto: UpdateAreaDto): Promise<AreaView> {
    // Only these two columns. Renaming is refused by TRG_evaluation_areas_fixed_wording anyway.
    const rows: [AreaView[], number] = await this.dataSource.query(
      `UPDATE evaluation_areas
          SET is_active = coalesce($2, is_active), sort_order = coalesce($3, sort_order)
        WHERE id = $1
        RETURNING id, code, name, sort_order AS "sortOrder", is_active AS "isActive"`,
      [id, dto.isActive ?? null, dto.sortOrder ?? null],
    );
    const area = rows[0][0];
    if (!area) {
      throw new BookingError(BookingErrorCode.AreaNotFound, 'Area not found');
    }
    return area;
  }

  /** Creates or replaces the evaluation of one completed driving lesson. */
  async evaluate(
    user: AuthUser,
    bookingId: string,
    dto: EvaluateDto,
  ): Promise<EvaluationView> {
    await this.dataSource.transaction(async (manager) => {
      // Lock the booking, so a concurrent completion change or second evaluation waits for us.
      const [booking]: {
        status: BookingStatus;
        type: LessonType;
        instructor_id: string;
      }[] = await manager.query(
        `SELECT b.status, l.type, l.instructor_id
           FROM bookings b JOIN lessons l ON l.id = b.lesson_id
          WHERE b.id = $1
            FOR UPDATE OF b`,
        [bookingId],
      );
      if (!booking) {
        throw new BookingError(
          BookingErrorCode.BookingNotFound,
          'Booking not found',
        );
      }
      if (user.role !== Role.Admin && booking.instructor_id !== user.id) {
        throw new BookingError(
          BookingErrorCode.NotYourLesson,
          'Only the lesson’s own instructor can evaluate it',
        );
      }
      if (
        booking.type !== LessonType.Driving ||
        booking.status !== BookingStatus.Completed
      ) {
        throw new BookingError(
          BookingErrorCode.EvaluationNotAllowed,
          'Only completed driving lessons can be evaluated',
        );
      }
      const active: { id: string }[] = await manager.query(
        `SELECT id FROM evaluation_areas WHERE is_active`,
      );
      const given = dto.scores.map((s) => s.areaId);
      const expected = new Set(active.map((a) => a.id));
      if (
        new Set(given).size !== given.length ||
        given.length !== expected.size ||
        !given.every((id) => expected.has(id))
      ) {
        throw new BookingError(
          BookingErrorCode.InvalidEvaluation,
          'Give exactly one score for every active evaluation area',
        );
      }
      // Upserts, not DELETE + INSERT: the app login has no DELETE right at all (least privilege).
      await manager.query(
        `INSERT INTO lesson_evaluations (booking_id, evaluated_by, comment)
         VALUES ($1, $2, $3)
         ON CONFLICT (booking_id) DO UPDATE
           SET evaluated_by = excluded.evaluated_by, comment = excluded.comment, updated_at = now()`,
        [bookingId, user.id, dto.comment?.trim() || null],
      );
      await manager.query(
        `INSERT INTO lesson_evaluation_scores (booking_id, area_id, score)
         SELECT $1, area_id, score FROM unnest($2::uuid[], $3::smallint[]) AS s(area_id, score)
         ON CONFLICT (booking_id, area_id) DO UPDATE SET score = excluded.score`,
        [bookingId, given, dto.scores.map((s) => s.score)],
      );
    });
    const [view] = await this.query(`e.booking_id = $1`, [bookingId]);
    return view;
  }

  /** All evaluations of one student, newest lesson first. */
  async forStudent(
    user: AuthUser,
    studentId: string,
  ): Promise<EvaluationView[]> {
    if (user.role === Role.Student && user.id !== studentId) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    return this.query(`b.student_id = $1`, [studentId]);
  }

  private async query(
    where: string,
    params: unknown[],
  ): Promise<EvaluationView[]> {
    const rows: EvaluationRow[] = await this.dataSource.query(
      `SELECT e.booking_id, l.id AS lesson_id, l.starts_at, b.transmission,
              i.id AS instructor_id, i.first_name, i.last_name, e.comment, e.updated_at,
              json_agg(json_build_object('areaId', a.id, 'code', a.code, 'name', a.name, 'score', s.score)
                       ORDER BY a.sort_order, a.code) AS scores
         FROM lesson_evaluations e
         JOIN bookings b ON b.id = e.booking_id
         JOIN lessons l ON l.id = b.lesson_id
         JOIN users i ON i.id = l.instructor_id
         JOIN lesson_evaluation_scores s ON s.booking_id = e.booking_id
         JOIN evaluation_areas a ON a.id = s.area_id
        WHERE ${where}
        GROUP BY e.booking_id, b.id, l.id, i.id
        ORDER BY l.starts_at DESC`,
      params,
    );
    return rows.map((r) => ({
      bookingId: r.booking_id,
      lessonId: r.lesson_id,
      startsAt: r.starts_at.toISOString(),
      transmission: r.transmission,
      instructor: {
        id: r.instructor_id,
        firstName: r.first_name,
        lastName: r.last_name,
      },
      comment: r.comment,
      evaluatedAt: r.updated_at.toISOString(),
      scores: r.scores,
    }));
  }
}
