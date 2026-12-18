import {
  BookingStatus,
  LessonStatus,
  GearOffer,
  LessonType,
  offersGear,
  Role,
  Transmission,
} from '@campus-booking/shared';
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../auth/auth-user';
import { isPostgresError, PgError } from '../common/postgres-errors';
import { Lesson } from '../lessons/entities/lesson.entity';
import { User } from '../users/entities/user.entity';
import { BookingError, BookingErrorCode } from './booking-errors';
import {
  assertStudentBookingHours,
  BOOKING_RULES,
  type BookingRules,
} from './booking-rules';
import { Booking } from './entities/booking.entity';

const HOUR_MS = 60 * 60 * 1000;

/**
 * The booking engine (ADR-006, ADR-007, ADR-016, ADR-018).
 *
 * Every booking runs in ONE transaction that locks rows in a fixed order:
 *   1. the student's row in `users`   (serialises all bookings by the same student)
 *   2. the lesson's row in `lessons`  (serialises all bookings of the same lesson)
 * After both locks are held, the checks below read committed data that no other booking
 * transaction can change until we commit. Always locking student -> lesson prevents deadlocks.
 *
 * The database constraints are the last line of defence if this code has a bug:
 * the partial unique index rejects a second active booking of the same lesson (23505).
 */
@Injectable()
export class BookingsService {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(BOOKING_RULES) private readonly rules: BookingRules,
  ) {}

  async book(
    studentId: string,
    lessonId: string,
    now: Date = new Date(),
    gear?: Transmission,
    bookedBy?: AuthUser,
  ): Promise<Booking> {
    return this.dataSource.transaction((manager) =>
      this.bookInTransaction(manager, studentId, lessonId, now, gear, bookedBy),
    );
  }

  /**
   * The booking itself, inside a transaction the caller owns. LessonsService uses it to create a
   * lesson and book it for a student in ONE transaction: if the booking fails, the lesson is not created.
   *
   * `bookedBy` is set when an instructor or admin books for a student. Then the student's
   * self-service limits (start 08:00–17:00, at most N upcoming driving lessons) do not apply, but every
   * rule that protects the data does: only the lesson's own instructor (or an admin), capacity, no double
   * booking and no overlapping lessons for the student.
   */
  async bookInTransaction(
    manager: EntityManager,
    studentId: string,
    lessonId: string,
    now: Date,
    gear?: Transmission,
    bookedBy?: AuthUser,
  ): Promise<Booking> {
    // Lock 1: the student (SELECT ... FOR UPDATE).
    const student = await manager.findOne(User, {
      where: { id: studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!student || !student.isActive) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    if (student.role !== Role.Student) {
      throw new BookingError(
        BookingErrorCode.NotAStudent,
        'Only students can book lessons',
      );
    }

    // Lock 2: the lesson (SELECT ... FOR UPDATE).
    const lesson = await manager.findOne(Lesson, {
      where: { id: lessonId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!lesson) {
      throw new BookingError(
        BookingErrorCode.LessonNotFound,
        'Lesson not found',
      );
    }
    if (lesson.status !== LessonStatus.Scheduled) {
      throw new BookingError(
        BookingErrorCode.LessonNotBookable,
        'Only scheduled lessons can be booked',
      );
    }
    if (lesson.startsAt.getTime() <= now.getTime()) {
      throw new BookingError(
        BookingErrorCode.LessonInPast,
        'The lesson has already started',
      );
    }
    if (
      bookedBy &&
      bookedBy.role !== Role.Admin &&
      lesson.instructorId !== bookedBy.id
    ) {
      throw new BookingError(
        BookingErrorCode.NotYourLesson,
        'Only the lesson’s instructor or an admin can book it for a student',
      );
    }
    if (!bookedBy) assertStudentBookingHours(lesson.type, lesson.startsAt);
    const transmission = chooseGear(lesson.transmission, gear);

    const alreadyBooked = await manager.exists(Booking, {
      where: { lessonId, studentId, status: BookingStatus.Booked },
    });
    if (alreadyBooked) {
      throw new BookingError(
        BookingErrorCode.AlreadyBooked,
        'You have already booked this lesson',
      );
    }

    const taken = await manager.count(Booking, {
      where: { lessonId, status: BookingStatus.Booked },
    });
    if (taken >= lesson.capacity) {
      throw new BookingError(BookingErrorCode.LessonFull, 'Lesson is full');
    }

    if (await this.hasOverlappingBooking(manager, studentId, lesson)) {
      throw new BookingError(
        BookingErrorCode.StudentOverlap,
        'You already have a lesson at that time',
      );
    }

    if (lesson.type === LessonType.Driving && !bookedBy) {
      const activeDriving = await this.countActiveDriving(
        manager,
        studentId,
        now,
      );
      if (activeDriving >= this.rules.maxActiveDriving) {
        throw new BookingError(
          BookingErrorCode.MaxActiveDriving,
          `You can have at most ${this.rules.maxActiveDriving} upcoming driving lessons`,
        );
      }
    }

    try {
      return await manager.save(
        manager.create(Booking, { lessonId, studentId, transmission }),
      );
    } catch (error) {
      // Should be unreachable because of the locks; the index is the safety net.
      if (isPostgresError(error, PgError.UniqueViolation)) {
        throw new BookingError(
          BookingErrorCode.AlreadyBooked,
          'You have already booked this lesson',
        );
      }
      throw error;
    }
  }

  /** The student's own bookings, soonest lesson first. */
  findForStudent(studentId: string): Promise<Booking[]> {
    return this.dataSource.getRepository(Booking).find({
      where: { studentId },
      relations: { lesson: true },
      order: { lesson: { startsAt: 'ASC' } },
    });
  }

  /**
   * Cancels a student's own booking. Another student's booking is reported as "not found",
   * so the API does not reveal which booking IDs exist.
   */
  async cancel(
    studentId: string,
    bookingId: string,
    now: Date = new Date(),
  ): Promise<Booking> {
    return this.dataSource.transaction(async (manager) => {
      const booking = await manager.findOne(Booking, {
        where: { id: bookingId, studentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!booking) {
        throw new BookingError(
          BookingErrorCode.BookingNotFound,
          'Booking not found',
        );
      }
      if (booking.status !== BookingStatus.Booked) {
        throw new BookingError(
          BookingErrorCode.NotCancellable,
          'Only active bookings can be cancelled',
        );
      }

      const lesson = await manager.findOneOrFail(Lesson, {
        where: { id: booking.lessonId },
      });
      const deadline =
        lesson.startsAt.getTime() - this.rules.cancellationHours * HOUR_MS;
      if (now.getTime() > deadline) {
        throw new BookingError(
          BookingErrorCode.CancellationTooLate,
          `Bookings can only be cancelled ${this.rules.cancellationHours} hours before the lesson`,
        );
      }

      // Status and cancelled_at change together (CHK_bookings_cancelled_at_matches_status).
      booking.status = BookingStatus.Cancelled;
      booking.cancelledAt = now;
      return manager.save(booking);
    });
  }

  /** Does the student have an active booking on another lesson that overlaps this one in time? */
  private async hasOverlappingBooking(
    manager: EntityManager,
    studentId: string,
    lesson: Lesson,
  ): Promise<boolean> {
    // '[)' like the instructor constraint: 09-10 and 10-11 do not overlap.
    const rows: unknown[] = await manager.query(
      `SELECT 1
         FROM bookings b
         JOIN lessons l ON l.id = b.lesson_id
        WHERE b.student_id = $1
          AND b.status = 'booked'
          AND l.status <> 'cancelled'
          AND tstzrange(l.starts_at, l.ends_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
        LIMIT 1`,
      [studentId, lesson.startsAt, lesson.endsAt],
    );
    return rows.length > 0;
  }

  /** Active bookings of driving lessons that have not started yet (ADR-018). */
  private async countActiveDriving(
    manager: EntityManager,
    studentId: string,
    now: Date,
  ): Promise<number> {
    const rows: { count: string }[] = await manager.query(
      `SELECT count(*) AS count
         FROM bookings b
         JOIN lessons l ON l.id = b.lesson_id
        WHERE b.student_id = $1
          AND b.status = 'booked'
          AND l.type = 'driving'
          AND l.status = 'scheduled'
          AND l.starts_at > $2::timestamptz`,
      [studentId, now],
    );
    return Number(rows[0].count);
  }
}

/**
 * The gear type the student drives in. A slot offering both needs the student's choice; a slot with
 * one gear type takes that one; theory classes have none (ADR-035).
 */
export function chooseGear(
  offer: GearOffer | null,
  requested: Transmission | undefined,
): Transmission | null {
  if (offer === null) {
    if (requested) {
      throw new BookingError(
        BookingErrorCode.GearNotOffered,
        'Theory classes have no gear type',
      );
    }
    return null;
  }
  if (offer === GearOffer.Both) {
    if (!requested) {
      throw new BookingError(
        BookingErrorCode.GearRequired,
        'Choose manual or automatic for this lesson',
      );
    }
    return requested;
  }
  if (requested && !offersGear(offer, requested)) {
    throw new BookingError(
      BookingErrorCode.GearNotOffered,
      `This lesson is only offered with ${offer} gear`,
    );
  }
  return offer;
}
