import {
  BookingStatus,
  LessonStatus,
  LessonType,
  Role,
  GearOffer,
} from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { BookingError, BookingErrorCode } from '../bookings/booking-errors';
import { BookingsService } from '../bookings/bookings.service';
import { Booking } from '../bookings/entities/booking.entity';
import type { Page } from '../common/pagination';
import { isPostgresError, PgError } from '../common/postgres-errors';
import { User } from '../users/entities/user.entity';
import { CompleteLessonDto } from './dto/complete-lesson.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { CalendarQuery } from './dto/calendar.query';
import { ListLessonsQuery } from './dto/list-lessons.query';
import { Lesson } from './entities/lesson.entity';
import type {
  CalendarLessonView,
  CompletionResult,
  CreatedLessonView,
  LessonCancellationResult,
  LessonView,
  ParticipantView,
} from './lesson-views';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PERIOD_DAYS = 14;
const MAX_PERIOD_DAYS = 92;

interface LessonRow {
  id: string;
  type: LessonType;
  status: LessonStatus;
  starts_at: Date;
  ends_at: Date;
  capacity: number;
  location: string | null;
  transmission: GearOffer | null;
  instructor_id: string;
  first_name: string;
  last_name: string;
  booked_count: number;
}

/**
 * Lessons: the calendar students book from and the instructor's own schedule (ADR-029).
 *
 * The list is written as one parameterised SQL statement, because it is the query the index
 * analysis is about (docs/PERFORMANCE.md, Q1): you can copy it into DataGrip and EXPLAIN it as it is.
 */
@Injectable()
export class LessonsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bookings: BookingsService,
  ) {}

  async list(
    user: AuthUser,
    query: ListLessonsQuery,
    now: Date = new Date(),
  ): Promise<Page<LessonView>> {
    let from = query.from ? new Date(query.from) : now;
    // Students only see lessons they could still book: scheduled and in the future.
    if (user.role === Role.Student && from < now) from = now;
    const to = query.to
      ? new Date(query.to)
      : new Date(from.getTime() + DEFAULT_PERIOD_DAYS * DAY_MS);
    if (
      to <= from ||
      to.getTime() - from.getTime() > MAX_PERIOD_DAYS * DAY_MS
    ) {
      throw new BookingError(
        BookingErrorCode.InvalidLesson,
        `"to" must be after "from" and at most ${MAX_PERIOD_DAYS} days later`,
      );
    }
    const status =
      user.role === Role.Student ? LessonStatus.Scheduled : query.status;

    const params: unknown[] = [from, to];
    const where = [`l.starts_at >= $1`, `l.starts_at < $2`];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };
    if (status) add('l.status = ?', status);
    if (query.type) add('l.type = ?', query.type);
    if (query.instructorId) add('l.instructor_id = ?', query.instructorId);
    // A slot offering both gear types matches either filter.
    if (query.transmission)
      add("l.transmission IN (?, 'both')", query.transmission);
    if (query.onlyAvailable) where.push('coalesce(bc.booked, 0) < l.capacity');
    // One row more than the page size tells whether there is a next page, so LIMIT can stop the scan
    // early. A total via count(*) OVER () cost 13.7 ms instead of 0.45 ms (docs/PERFORMANCE.md, E6).
    params.push(query.limit + 1, (query.page - 1) * query.limit);

    const rows: LessonRow[] = await this.dataSource.query(
      `SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
              l.transmission, l.instructor_id, u.first_name, u.last_name,
              coalesce(bc.booked, 0)::int AS booked_count
         FROM lessons l
         JOIN users u ON u.id = l.instructor_id
         LEFT JOIN LATERAL (
           SELECT count(*) AS booked
             FROM bookings b
            WHERE b.lesson_id = l.id AND b.status = 'booked'
         ) bc ON true
        WHERE ${where.join(' AND ')}
        ORDER BY l.starts_at, l.id
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return {
      items: rows.slice(0, query.limit).map(toLessonView),
      page: query.page,
      limit: query.limit,
      hasMore: rows.length > query.limit,
    };
  }

  /**
   * The staff calendar: lessons in a period with their participants, in ONE statement (json_agg),
   * so the calendar needs no request per lesson. Cancelled bookings are left out; completed lessons
   * show who attended instead of an empty "0/1 booked".
   */
  async calendar(
    user: AuthUser,
    query: CalendarQuery,
  ): Promise<CalendarLessonView[]> {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (to <= from || to.getTime() - from.getTime() > 14 * DAY_MS) {
      throw new BookingError(
        BookingErrorCode.InvalidLesson,
        '"to" must be after "from" and at most 14 days later',
      );
    }
    const instructorId =
      user.role === Role.Admin ? (query.instructorId ?? null) : user.id;
    const rows: (LessonRow & {
      participants: CalendarLessonView['participants'];
    })[] = await this.dataSource.query(
      `SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
              l.transmission, l.instructor_id, u.first_name, u.last_name,
              count(b.id) FILTER (WHERE b.status = 'booked')::int AS booked_count,
              coalesce(json_agg(json_build_object(
                         'bookingId', b.id, 'status', b.status, 'transmission', b.transmission,
                         'student', json_build_object('id', s.id, 'firstName', s.first_name, 'lastName', s.last_name))
                       ORDER BY s.first_name, s.last_name)
                       FILTER (WHERE b.id IS NOT NULL), '[]') AS participants
         FROM lessons l
         JOIN users u ON u.id = l.instructor_id
         LEFT JOIN bookings b ON b.lesson_id = l.id AND b.status <> 'cancelled'
         LEFT JOIN users s ON s.id = b.student_id
        WHERE l.starts_at >= $1 AND l.starts_at < $2
          AND ($3::uuid IS NULL OR l.instructor_id = $3)
        GROUP BY l.id, u.id
        ORDER BY l.starts_at, l.id
        LIMIT 1000`,
      [from, to, instructorId],
    );
    return rows.map((r) => ({
      ...toLessonView(r),
      participants: r.participants,
    }));
  }

  /**
   * Creates a lesson, optionally repeated weekly and optionally booked directly for a student, in ONE
   * transaction: either everything is created or nothing is. Overlaps are still refused by the
   * database's EXCLUDE constraint (→ INSTRUCTOR_OVERLAP), and the booking goes through the same
   * booking engine as a student's own booking (locks, capacity, no double booking, no overlap).
   */
  async create(
    user: AuthUser,
    dto: CreateLessonDto,
    now: Date = new Date(),
  ): Promise<CreatedLessonView> {
    const instructorId = user.role === Role.Admin ? dto.instructorId : user.id;
    if (!instructorId) {
      throw new BookingError(
        BookingErrorCode.InvalidLesson,
        'Admins must give instructorId',
      );
    }
    const repeatWeeks = dto.repeatWeeks ?? 0;
    if (dto.studentId && repeatWeeks > 0) {
      throw new BookingError(
        BookingErrorCode.InvalidLesson,
        'A repeated lesson cannot be booked for a student in the same step',
      );
    }
    const instructor = await this.dataSource.getRepository(User).findOne({
      where: { id: instructorId, role: Role.Instructor, isActive: true },
    });
    if (!instructor) {
      throw new BookingError(
        BookingErrorCode.InstructorNotFound,
        'Instructor not found',
      );
    }
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    // A driving lesson without a gear type is in a manual car, as all lessons were before ADR-035.
    // A theory class with one is rejected by CHK_lessons_transmission_driving_only (→ 400).
    const transmission =
      dto.transmission ??
      (dto.type === LessonType.Driving ? GearOffer.Manual : null);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const lessons: Lesson[] = [];
        for (let week = 0; week <= repeatWeeks; week++) {
          lessons.push(
            await manager.getRepository(Lesson).save({
              type: dto.type,
              instructorId,
              startsAt: new Date(startsAt.getTime() + week * 7 * DAY_MS),
              endsAt: new Date(endsAt.getTime() + week * 7 * DAY_MS),
              capacity: dto.capacity,
              location: dto.location ?? null,
              transmission,
            }),
          );
        }
        const first = lessons[0];
        let bookedFor: CreatedLessonView['bookedFor'] = null;
        if (dto.studentId) {
          await this.bookings.bookInTransaction(
            manager,
            dto.studentId,
            first.id,
            now,
            undefined,
            user,
          );
          const student = await manager
            .getRepository(User)
            .findOneByOrFail({ id: dto.studentId });
          bookedFor = {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
          };
        }
        return {
          ...toLessonView({
            id: first.id,
            type: first.type,
            status: LessonStatus.Scheduled,
            starts_at: first.startsAt,
            ends_at: first.endsAt,
            capacity: first.capacity,
            location: first.location,
            transmission: first.transmission,
            instructor_id: instructor.id,
            first_name: instructor.firstName,
            last_name: instructor.lastName,
            booked_count: bookedFor ? 1 : 0,
          }),
          createdCount: lessons.length,
          bookedFor,
        };
      });
    } catch (error) {
      throw toLessonWriteError(error);
    }
  }

  /**
   * Changes the time, place or gear of a future lesson that nobody has booked: a booked student would
   * otherwise find their lesson moved without being asked. The lesson row is locked, so a student
   * cannot book it while it changes. The EXCLUDE constraint still refuses an overlap.
   */
  async update(
    user: AuthUser,
    lessonId: string,
    dto: UpdateLessonDto,
    now: Date = new Date(),
  ): Promise<LessonView> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const lesson = await this.findOwnLesson(manager, user, lessonId, true);
        if (
          lesson.status !== LessonStatus.Scheduled ||
          lesson.startsAt.getTime() <= now.getTime()
        ) {
          throw new BookingError(
            BookingErrorCode.LessonNotBookable,
            'Only future, scheduled lessons can be changed',
          );
        }
        const active = await manager.count(Booking, {
          where: { lessonId, status: BookingStatus.Booked },
        });
        if (active > 0) {
          throw new BookingError(
            BookingErrorCode.LessonHasBookings,
            'The lesson is booked; cancel it or ask the student first',
          );
        }
        if (dto.startsAt) lesson.startsAt = new Date(dto.startsAt);
        if (dto.endsAt) lesson.endsAt = new Date(dto.endsAt);
        if (dto.location !== undefined) lesson.location = dto.location || null;
        if (dto.transmission) lesson.transmission = dto.transmission;
        await manager.save(lesson);
      });
    } catch (error) {
      throw toLessonWriteError(error);
    }
    return this.view(lessonId);
  }

  /** One lesson as the list shows it (with instructor and booked count). */
  private async view(lessonId: string): Promise<LessonView> {
    const [row]: LessonRow[] = await this.dataSource.query(
      `SELECT l.id, l.type, l.status, l.starts_at, l.ends_at, l.capacity, l.location,
              l.transmission, l.instructor_id, u.first_name, u.last_name,
              (SELECT count(*) FROM bookings b
                WHERE b.lesson_id = l.id AND b.status = 'booked')::int AS booked_count
         FROM lessons l JOIN users u ON u.id = l.instructor_id
        WHERE l.id = $1`,
      [lessonId],
    );
    return toLessonView(row);
  }

  async participants(
    user: AuthUser,
    lessonId: string,
  ): Promise<ParticipantView[]> {
    const lesson = await this.findOwnLesson(this.dataSource, user, lessonId);
    const rows: {
      id: string;
      status: BookingStatus;
      booked_at: Date;
      instructor_note: string | null;
      student_id: string;
      first_name: string;
      last_name: string;
    }[] = await this.dataSource.query(
      `SELECT b.id, b.status, b.booked_at, b.instructor_note,
              u.id AS student_id, u.first_name, u.last_name
         FROM bookings b JOIN users u ON u.id = b.student_id
        WHERE b.lesson_id = $1
        ORDER BY u.last_name, u.first_name`,
      [lesson.id],
    );
    return rows.map((r) => ({
      bookingId: r.id,
      status: r.status,
      bookedAt: r.booked_at.toISOString(),
      instructorNote: r.instructor_note,
      student: {
        id: r.student_id,
        firstName: r.first_name,
        lastName: r.last_name,
      },
    }));
  }

  /**
   * Marks a lesson as held. ONE transaction over two tables (Transactions exercise 9): the lesson
   * becomes `completed` and every active booking becomes `completed` or `no_show`. If anything
   * fails, nothing changes, so progress can never count a lesson that is not completed.
   */
  async complete(
    user: AuthUser,
    lessonId: string,
    dto: CompleteLessonDto,
    now: Date = new Date(),
  ): Promise<CompletionResult> {
    return this.dataSource.transaction(async (manager) => {
      // Lock the lesson first, so a booking cannot slip in while we close it.
      const lesson = await this.findOwnLesson(manager, user, lessonId, true);
      if (lesson.status !== LessonStatus.Scheduled) {
        throw new BookingError(
          BookingErrorCode.LessonNotCompletable,
          'Only scheduled lessons can be completed',
        );
      }
      if (lesson.startsAt.getTime() > now.getTime()) {
        throw new BookingError(
          BookingErrorCode.LessonNotCompletable,
          'A lesson cannot be completed before it has started',
        );
      }
      await manager.update(
        Lesson,
        { id: lesson.id },
        {
          status: LessonStatus.Completed,
        },
      );
      // For UPDATE, TypeORM returns [rows, affectedCount]; RETURNING gives the new statuses.
      const [updated] = await manager.query<
        [{ status: BookingStatus }[], number]
      >(
        `UPDATE bookings
            SET status = CASE WHEN student_id = ANY($2::uuid[])
                              THEN 'no_show'::bookings_status_enum
                              ELSE 'completed'::bookings_status_enum END
          WHERE lesson_id = $1 AND status = 'booked'
          RETURNING status`,
        [lesson.id, dto.noShowStudentIds ?? []],
      );
      return {
        lessonId: lesson.id,
        completed: updated.filter((r) => r.status === BookingStatus.Completed)
          .length,
        noShow: updated.filter((r) => r.status === BookingStatus.NoShow).length,
      };
    });
  }

  /** Cancels a lesson that has not started, and every active booking on it, in one transaction. */
  async cancel(
    user: AuthUser,
    lessonId: string,
    now: Date = new Date(),
  ): Promise<LessonCancellationResult> {
    return this.dataSource.transaction(async (manager) => {
      const lesson = await this.findOwnLesson(manager, user, lessonId, true);
      if (
        lesson.status !== LessonStatus.Scheduled ||
        lesson.startsAt.getTime() <= now.getTime()
      ) {
        throw new BookingError(
          BookingErrorCode.LessonNotCancellable,
          'Only scheduled lessons that have not started can be cancelled',
        );
      }
      await manager.update(
        Lesson,
        { id: lesson.id },
        {
          status: LessonStatus.Cancelled,
        },
      );
      const result = await manager.update(
        Booking,
        { lessonId: lesson.id, status: BookingStatus.Booked },
        { status: BookingStatus.Cancelled, cancelledAt: now },
      );
      return { lessonId: lesson.id, cancelledBookings: result.affected ?? 0 };
    });
  }

  /** The instructor's feedback on one student's lesson; it feeds the AI summary (ADR-030). */
  async setNote(
    user: AuthUser,
    lessonId: string,
    bookingId: string,
    note: string,
  ): Promise<ParticipantView> {
    const lesson = await this.findOwnLesson(this.dataSource, user, lessonId);
    const booking = await this.dataSource.getRepository(Booking).findOne({
      where: { id: bookingId, lessonId: lesson.id },
      relations: { student: true },
    });
    if (!booking) {
      throw new BookingError(
        BookingErrorCode.BookingNotFound,
        'Booking not found',
      );
    }
    if (
      booking.status !== BookingStatus.Completed &&
      booking.status !== BookingStatus.NoShow
    ) {
      throw new BookingError(
        BookingErrorCode.NoteNotAllowed,
        'Notes can only be written after the lesson has been completed',
      );
    }
    await this.dataSource
      .getRepository(Booking)
      .update({ id: booking.id }, { instructorNote: note });
    return {
      bookingId: booking.id,
      status: booking.status,
      bookedAt: booking.bookedAt.toISOString(),
      instructorNote: note,
      student: {
        id: booking.student.id,
        firstName: booking.student.firstName,
        lastName: booking.student.lastName,
      },
    };
  }

  /** Loads a lesson the user may manage: their own as instructor, any as admin. */
  private async findOwnLesson(
    source: DataSource | EntityManager,
    user: AuthUser,
    lessonId: string,
    lock = false,
  ): Promise<Lesson> {
    const lesson = await source.getRepository(Lesson).findOne({
      where: { id: lessonId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!lesson) {
      throw new BookingError(
        BookingErrorCode.LessonNotFound,
        'Lesson not found',
      );
    }
    if (user.role !== Role.Admin && lesson.instructorId !== user.id) {
      throw new BookingError(
        BookingErrorCode.NotYourLesson,
        'Only the lesson’s instructor or an admin can do this',
      );
    }
    return lesson;
  }
}

/** Constraint violations from creating or changing lessons → the API's error codes. */
function toLessonWriteError(error: unknown): unknown {
  // The database is the last line of defence (DATABASE.md, Constraints).
  if (isPostgresError(error, PgError.ExclusionViolation)) {
    return new BookingError(
      BookingErrorCode.InstructorOverlap,
      'The instructor already has a lesson at that time',
    );
  }
  if (isPostgresError(error, PgError.CheckViolation)) {
    return new BookingError(
      BookingErrorCode.InvalidLesson,
      'Invalid lesson: check the times, that a driving lesson has capacity 1 and that only driving lessons have a gear type',
    );
  }
  return error;
}

function toLessonView(row: LessonRow): LessonView {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    startsAt: row.starts_at.toISOString(),
    endsAt: row.ends_at.toISOString(),
    capacity: row.capacity,
    bookedCount: row.booked_count,
    seatsLeft: Math.max(row.capacity - row.booked_count, 0),
    location: row.location,
    transmission: row.transmission,
    instructor: {
      id: row.instructor_id,
      firstName: row.first_name,
      lastName: row.last_name,
    },
  };
}
