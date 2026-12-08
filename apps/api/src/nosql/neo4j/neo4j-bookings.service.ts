import {
  BookingStatus,
  LessonStatus,
  LessonType,
  Role,
  GearOffer,
} from '@campus-booking/shared';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import neo4j, { ManagedTransaction } from 'neo4j-driver';
import type { AuthUser } from '../../auth/auth-user';
import { BookingError, BookingErrorCode } from '../../bookings/booking-errors';
import {
  assertStudentBookingHours,
  BOOKING_RULES,
  type BookingRules,
} from '../../bookings/booking-rules';
import type { Page } from '../../common/pagination';
import type { ListLessonsQuery } from '../../lessons/dto/list-lessons.query';
import type { LessonView } from '../../lessons/lesson-views';
import type { ProgressView } from '../../students/progress.service';
import {
  type BookingView,
  DAY_MS,
  DEFAULT_PERIOD_DAYS,
  HOUR_MS,
  type StudentBookingView,
} from '../nosql-views';
import { Neo4jConnection } from './neo4j.connection';

/**
 * The booking engine on Neo4j (ADR-032). Graph model (Graph databases s. 17, 30):
 *   (:Instructor)-[:TEACHES]->(:Lesson)<-[:BOOKED {id, status, bookedAt, cancelledAt, instructorNote}]-(:Student)
 * The booking table becomes a relationship with properties.
 *
 * Concurrency: Neo4j transactions take write locks on the nodes they change and hold them until
 * commit, like SELECT … FOR UPDATE. We lock the student node, then the lesson node, by writing a
 * `_lock` property: the same fixed order as in Postgres (ADR-016), so no deadlock between bookings.
 * `executeWrite` retries transient errors (including deadlocks) automatically.
 */
@Injectable()
export class Neo4jBookingsService {
  constructor(
    private readonly neo4jConnection: Neo4jConnection,
    @Inject(BOOKING_RULES) private readonly rules: BookingRules,
  ) {}

  async listLessons(
    user: AuthUser,
    query: ListLessonsQuery,
    now = new Date(),
  ): Promise<Page<LessonView>> {
    let from = query.from ? new Date(query.from) : now;
    if (user.role === Role.Student && from < now) from = now;
    const to = query.to
      ? new Date(query.to)
      : new Date(from.getTime() + DEFAULT_PERIOD_DAYS * DAY_MS);
    const status =
      user.role === Role.Student
        ? LessonStatus.Scheduled
        : (query.status ?? null);
    const session = this.neo4jConnection.driver.session();
    try {
      const result = await session.executeRead((tx) =>
        tx.run(
          `MATCH (i:Instructor)-[:TEACHES]->(l:Lesson)
           WHERE l.startsAt >= datetime($from) AND l.startsAt < datetime($to)
             AND ($status IS NULL OR l.status = $status)
             AND ($type IS NULL OR l.type = $type)
             AND ($instructorId IS NULL OR i.id = $instructorId)
             AND ($transmission IS NULL OR l.transmission IN [$transmission, 'both'])
           OPTIONAL MATCH (:Student)-[b:BOOKED {status: 'booked'}]->(l)
           WITH l, i, count(b) AS booked
           WHERE NOT $onlyAvailable OR booked < l.capacity
           RETURN l.id AS id, l.type AS type, l.status AS status, l.capacity AS capacity,
                  l.location AS location, l.transmission AS transmission, toString(l.startsAt) AS startsAt, toString(l.endsAt) AS endsAt,
                  i.id AS instructorId, i.firstName AS firstName, i.lastName AS lastName, booked
           ORDER BY l.startsAt, l.id
           SKIP $skip LIMIT $limit`,
          {
            from: from.toISOString(),
            to: to.toISOString(),
            status,
            type: query.type ?? null,
            instructorId: query.instructorId ?? null,
            transmission: query.transmission ?? null,
            onlyAvailable: query.onlyAvailable ?? false,
            // SKIP and LIMIT must be integers; plain JS numbers would be sent as floats.
            skip: neo4j.int((query.page - 1) * query.limit),
            limit: neo4j.int(query.limit + 1),
          },
        ),
      );
      const items: LessonView[] = result.records.map((r) => ({
        id: r.get('id') as string,
        type: r.get('type') as LessonType,
        status: r.get('status') as LessonStatus,
        startsAt: isoString(r.get('startsAt')),
        endsAt: isoString(r.get('endsAt')),
        capacity: r.get('capacity') as number,
        bookedCount: r.get('booked') as number,
        seatsLeft: Math.max(
          (r.get('capacity') as number) - (r.get('booked') as number),
          0,
        ),
        location: r.get('location') as string | null,
        transmission: r.get('transmission') as GearOffer | null,
        instructor: {
          id: r.get('instructorId') as string,
          firstName: r.get('firstName') as string,
          lastName: r.get('lastName') as string,
        },
      }));
      return {
        items: items.slice(0, query.limit),
        page: query.page,
        limit: query.limit,
        hasMore: items.length > query.limit,
      };
    } finally {
      await session.close();
    }
  }

  async book(
    studentId: string,
    lessonId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const session = this.neo4jConnection.driver.session();
    try {
      return await session.executeWrite((tx) =>
        this.bookInTx(tx, studentId, lessonId, now),
      );
    } finally {
      await session.close();
    }
  }

  private async bookInTx(
    tx: ManagedTransaction,
    studentId: string,
    lessonId: string,
    now: Date,
  ): Promise<BookingView> {
    // 1. Lock the student node, then the lesson node (fixed order, like ADR-016).
    const locked = await tx.run(
      `OPTIONAL MATCH (s:User {id: $studentId})
       FOREACH (_ IN CASE WHEN s IS NULL THEN [] ELSE [1] END | SET s._lock = coalesce(s._lock, 0) + 1)
       WITH s
       OPTIONAL MATCH (l:Lesson {id: $lessonId})
       FOREACH (_ IN CASE WHEN l IS NULL THEN [] ELSE [1] END | SET l._lock = coalesce(l._lock, 0) + 1)
       RETURN s IS NOT NULL AND s.isActive AS studentOk, s:Student AS isStudent,
              l IS NOT NULL AS lessonFound, l.status AS status, l.type AS type, l.capacity AS capacity,
              toString(l.startsAt) AS startsAt, toString(l.endsAt) AS endsAt`,
      { studentId, lessonId },
    );
    const row = locked.records[0];
    if (!row.get('studentOk')) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    if (!row.get('isStudent')) {
      throw new BookingError(
        BookingErrorCode.NotAStudent,
        'Only students can book lessons',
      );
    }
    if (!row.get('lessonFound')) {
      throw new BookingError(
        BookingErrorCode.LessonNotFound,
        'Lesson not found',
      );
    }
    if (row.get('status') !== LessonStatus.Scheduled) {
      throw new BookingError(
        BookingErrorCode.LessonNotBookable,
        'Only scheduled lessons can be booked',
      );
    }
    const startsAt = isoString(row.get('startsAt'));
    if (new Date(startsAt).getTime() <= now.getTime()) {
      throw new BookingError(
        BookingErrorCode.LessonInPast,
        'The lesson has already started',
      );
    }
    assertStudentBookingHours(row.get('type') as string, new Date(startsAt));

    // 2. Every rule in one pattern-matching query, read while both locks are held.
    const checks = await tx.run(
      `MATCH (s:Student {id: $studentId}), (l:Lesson {id: $lessonId})
       OPTIONAL MATCH (s)-[own:BOOKED {status: 'booked'}]->(l)
       OPTIONAL MATCH (:Student)-[taken:BOOKED {status: 'booked'}]->(l)
       WITH s, l, count(DISTINCT own) AS alreadyBooked, count(DISTINCT taken) AS seatsTaken
       OPTIONAL MATCH (s)-[:BOOKED {status: 'booked'}]->(o:Lesson)
       WHERE o.id <> l.id AND o.status <> 'cancelled' AND o.startsAt < l.endsAt AND o.endsAt > l.startsAt
       WITH s, l, alreadyBooked, seatsTaken, count(o) AS overlaps
       OPTIONAL MATCH (s)-[:BOOKED {status: 'booked'}]->(d:Lesson {type: 'driving', status: 'scheduled'})
       WHERE d.startsAt > datetime($now)
       RETURN alreadyBooked, seatsTaken, overlaps, count(d) AS upcomingDriving`,
      { studentId, lessonId, now: now.toISOString() },
    );
    const c = checks.records[0];
    if ((c.get('alreadyBooked') as number) > 0) {
      throw new BookingError(
        BookingErrorCode.AlreadyBooked,
        'You have already booked this lesson',
      );
    }
    if ((c.get('seatsTaken') as number) >= (row.get('capacity') as number)) {
      throw new BookingError(BookingErrorCode.LessonFull, 'Lesson is full');
    }
    if ((c.get('overlaps') as number) > 0) {
      throw new BookingError(
        BookingErrorCode.StudentOverlap,
        'You already have a lesson at that time',
      );
    }
    if (
      row.get('type') === LessonType.Driving &&
      (c.get('upcomingDriving') as number) >= this.rules.maxActiveDriving
    ) {
      throw new BookingError(
        BookingErrorCode.MaxActiveDriving,
        `You can have at most ${this.rules.maxActiveDriving} upcoming driving lessons`,
      );
    }

    // 3. The booking is a relationship with properties.
    const id = randomUUID();
    await tx.run(
      `MATCH (s:Student {id: $studentId}), (l:Lesson {id: $lessonId})
       CREATE (s)-[:BOOKED {id: $id, status: 'booked', bookedAt: datetime($now),
                            cancelledAt: null, instructorNote: null}]->(l)`,
      { studentId, lessonId, id, now: now.toISOString() },
    );
    return {
      id,
      lessonId,
      studentId,
      status: BookingStatus.Booked,
      bookedAt: now.toISOString(),
      cancelledAt: null,
    };
  }

  async cancel(
    studentId: string,
    bookingId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const session = this.neo4jConnection.driver.session();
    try {
      return await session.executeWrite(async (tx) => {
        const found = await tx.run(
          `MATCH (s:Student {id: $studentId})-[b:BOOKED {id: $bookingId}]->(l:Lesson)
           SET b._lock = coalesce(b._lock, 0) + 1
           RETURN b.status AS status, toString(b.bookedAt) AS bookedAt, l.id AS lessonId,
                  toString(l.startsAt) AS startsAt`,
          { studentId, bookingId },
        );
        const r = found.records[0];
        if (!r)
          throw new BookingError(
            BookingErrorCode.BookingNotFound,
            'Booking not found',
          );
        if (r.get('status') !== BookingStatus.Booked) {
          throw new BookingError(
            BookingErrorCode.NotCancellable,
            'Only active bookings can be cancelled',
          );
        }
        const deadline =
          new Date(isoString(r.get('startsAt'))).getTime() -
          this.rules.cancellationHours * HOUR_MS;
        if (now.getTime() > deadline) {
          throw new BookingError(
            BookingErrorCode.CancellationTooLate,
            `Bookings can only be cancelled ${this.rules.cancellationHours} hours before the lesson`,
          );
        }
        await tx.run(
          `MATCH ()-[b:BOOKED {id: $bookingId}]->()
           SET b.status = 'cancelled', b.cancelledAt = datetime($now)`,
          { bookingId, now: now.toISOString() },
        );
        return {
          id: bookingId,
          lessonId: r.get('lessonId') as string,
          studentId,
          status: BookingStatus.Cancelled,
          bookedAt: isoString(r.get('bookedAt')),
          cancelledAt: now.toISOString(),
        };
      });
    } finally {
      await session.close();
    }
  }

  async myBookings(studentId: string): Promise<StudentBookingView[]> {
    const session = this.neo4jConnection.driver.session();
    try {
      const result = await session.executeRead((tx) =>
        tx.run(
          `MATCH (:Student {id: $studentId})-[b:BOOKED]->(l:Lesson)
           RETURN b.id AS id, l.id AS lessonId, b.status AS status,
                  toString(b.bookedAt) AS bookedAt, toString(b.cancelledAt) AS cancelledAt,
                  l.type AS type, toString(l.startsAt) AS startsAt, toString(l.endsAt) AS endsAt,
                  l.status AS lessonStatus
           ORDER BY l.startsAt LIMIT 200`,
          { studentId },
        ),
      );
      return result.records.map((r) => ({
        id: r.get('id') as string,
        lessonId: r.get('lessonId') as string,
        studentId,
        status: r.get('status') as BookingStatus,
        bookedAt: isoString(r.get('bookedAt')),
        cancelledAt: r.get('cancelledAt')
          ? isoString(r.get('cancelledAt'))
          : null,
        lesson: {
          type: r.get('type') as string,
          startsAt: isoString(r.get('startsAt')),
          endsAt: isoString(r.get('endsAt')),
          status: r.get('lessonStatus') as string,
        },
      }));
    } finally {
      await session.close();
    }
  }

  async progress(user: AuthUser, studentId: string): Promise<ProgressView> {
    if (user.role === Role.Student && user.id !== studentId) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const session = this.neo4jConnection.driver.session();
    try {
      const result = await session.executeRead((tx) =>
        tx.run(
          `MATCH (s:Student {id: $studentId})
           OPTIONAL MATCH (s)-[b:BOOKED]->(l:Lesson)
           RETURN s.drivingLessonsGoal AS drivingGoal, s.theoryLessonsGoal AS theoryGoal,
                  sum(CASE WHEN b.status = 'completed' AND l.type = 'driving'
                           THEN toInteger(floor(duration.inSeconds(l.startsAt, l.endsAt).seconds / 2700.0)) ELSE 0 END) AS drivingCompleted,
                  count(CASE WHEN b.status = 'completed' AND l.type = 'theory' THEN 1 END) AS theoryCompleted,
                  count(CASE WHEN b.status = 'no_show' THEN 1 END) AS noShows,
                  count(CASE WHEN b.status = 'booked' AND l.startsAt > datetime() THEN 1 END) AS upcoming`,
          { studentId },
        ),
      );
      const r = result.records[0];
      if (!r)
        throw new BookingError(
          BookingErrorCode.StudentNotFound,
          'Student not found',
        );
      return {
        studentId,
        driving: {
          completed: r.get('drivingCompleted') as number,
          goal: r.get('drivingGoal') as number,
        },
        theory: {
          completed: r.get('theoryCompleted') as number,
          goal: r.get('theoryGoal') as number,
        },
        noShows: r.get('noShows') as number,
        upcoming: r.get('upcoming') as number,
      };
    } finally {
      await session.close();
    }
  }
}

/** Neo4j's toString(datetime) gives e.g. 2026-12-07T08:00Z; normalise to the same ISO form as Postgres. */
function isoString(value: unknown): string {
  return new Date(String(value)).toISOString();
}
