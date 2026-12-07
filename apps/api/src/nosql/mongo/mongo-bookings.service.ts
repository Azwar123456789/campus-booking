import {
  BookingStatus,
  LessonStatus,
  LessonType,
  Role,
  GearOffer,
} from '@campus-booking/shared';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Filter } from 'mongodb';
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
import {
  COLLECTIONS,
  type EmbeddedBooking,
  type LessonDocument,
  type UserDocument,
} from './mongo-documents';
import { MongoConnection } from './mongo.connection';

/**
 * The booking engine on MongoDB (ADR-032): the same rules as BookingsService on Postgres.
 *
 * Concurrency is handled differently. Postgres locks rows and makes the others WAIT (pessimistic).
 * MongoDB transactions are optimistic: two transactions that write the same document get a
 * WriteConflict, one is aborted and `withTransaction` RETRIES it from the start.
 * - Same lesson: the conditional update `bookedCount < capacity` is atomic on one document, so the
 *   capacity can never be exceeded, even without a transaction.
 * - Same student, two overlapping lessons (two documents): each transaction first writes the
 *   student's document (`bookingVersion`). That write conflicts, so the second transaction is
 *   retried and then sees the first booking in its overlap check.
 * Multi-document transactions require a replica set (MongoDB Dag 2); the dev container is one.
 */
@Injectable()
export class MongoBookingsService {
  constructor(
    private readonly mongo: MongoConnection,
    @Inject(BOOKING_RULES) private readonly rules: BookingRules,
  ) {}

  private get users() {
    return this.mongo.db.collection<UserDocument>(COLLECTIONS.users);
  }

  private get lessons() {
    return this.mongo.db.collection<LessonDocument>(COLLECTIONS.lessons);
  }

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
    const filter: Filter<LessonDocument> = {
      startsAt: { $gte: from, $lt: to },
    };
    const status =
      user.role === Role.Student ? LessonStatus.Scheduled : query.status;
    if (status) filter.status = status;
    if (query.type) filter.type = query.type;
    if (query.instructorId) filter['instructor._id'] = query.instructorId;
    // A slot offering both gear types matches either filter.
    if (query.transmission)
      filter.transmission = { $in: [query.transmission, GearOffer.Both] };
    // The seat count is stored, so "only available" is a plain comparison of two fields.
    if (query.onlyAvailable)
      filter.$expr = { $lt: ['$bookedCount', '$capacity'] };

    const docs = await this.lessons
      .find(filter, { projection: { bookings: 0 } })
      .sort({ startsAt: 1, _id: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit + 1)
      .toArray();
    return {
      items: docs.slice(0, query.limit).map(toLessonView),
      page: query.page,
      limit: query.limit,
      hasMore: docs.length > query.limit,
    };
  }

  async book(
    studentId: string,
    lessonId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const session = this.mongo.mongoClient.startSession();
    try {
      return await session.withTransaction(
        async () => {
          // 1. Write to the student's document first: serialises this student's bookings.
          const student = await this.users.findOneAndUpdate(
            { _id: studentId },
            { $inc: { bookingVersion: 1 } },
            { session, returnDocument: 'after' },
          );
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

          const lesson = await this.lessons.findOne(
            { _id: lessonId },
            { session, projection: { bookings: 0 } },
          );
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
          assertStudentBookingHours(lesson.type, lesson.startsAt);

          // 2. Overlap with the student's other active bookings (across documents).
          const overlapping = await this.lessons.findOne(
            {
              status: { $ne: LessonStatus.Cancelled },
              startsAt: { $lt: lesson.endsAt },
              endsAt: { $gt: lesson.startsAt },
              bookings: {
                $elemMatch: { studentId, status: BookingStatus.Booked },
              },
            },
            { session, projection: { _id: 1 } },
          );
          if (overlapping?._id === lessonId) {
            throw new BookingError(
              BookingErrorCode.AlreadyBooked,
              'You have already booked this lesson',
            );
          }
          if (overlapping) {
            throw new BookingError(
              BookingErrorCode.StudentOverlap,
              'You already have a lesson at that time',
            );
          }

          if (lesson.type === LessonType.Driving) {
            const upcoming = await this.lessons.countDocuments(
              {
                type: LessonType.Driving,
                status: LessonStatus.Scheduled,
                startsAt: { $gt: now },
                bookings: {
                  $elemMatch: { studentId, status: BookingStatus.Booked },
                },
              },
              { session },
            );
            if (upcoming >= this.rules.maxActiveDriving) {
              throw new BookingError(
                BookingErrorCode.MaxActiveDriving,
                `You can have at most ${this.rules.maxActiveDriving} upcoming driving lessons`,
              );
            }
          }

          // 3. One atomic, conditional update on the lesson document: free seat AND not already
          //    booked by this student, or nothing happens.
          const booking: EmbeddedBooking = {
            _id: randomUUID(),
            studentId,
            student: {
              firstName: student.firstName,
              lastName: student.lastName,
            },
            status: BookingStatus.Booked,
            bookedAt: now,
            cancelledAt: null,
            instructorNote: null,
          };
          const result = await this.lessons.updateOne(
            {
              _id: lessonId,
              status: LessonStatus.Scheduled,
              $expr: { $lt: ['$bookedCount', '$capacity'] },
              bookings: {
                $not: {
                  $elemMatch: { studentId, status: BookingStatus.Booked },
                },
              },
            },
            { $push: { bookings: booking }, $inc: { bookedCount: 1 } },
            { session },
          );
          if (result.modifiedCount === 0) {
            throw new BookingError(
              BookingErrorCode.LessonFull,
              'Lesson is full',
            );
          }
          return toBookingView(lessonId, booking);
        },
        { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
      );
    } finally {
      await session.endSession();
    }
  }

  /** One document, one atomic update: no transaction needed (MongoDB: single-document atomicity). */
  async cancel(
    studentId: string,
    bookingId: string,
    now = new Date(),
  ): Promise<BookingView> {
    const lesson = await this.lessons.findOne({
      bookings: { $elemMatch: { _id: bookingId, studentId } },
    });
    const booking = lesson?.bookings.find((b) => b._id === bookingId);
    if (!lesson || !booking) {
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
    const deadline =
      lesson.startsAt.getTime() - this.rules.cancellationHours * HOUR_MS;
    if (now.getTime() > deadline) {
      throw new BookingError(
        BookingErrorCode.CancellationTooLate,
        `Bookings can only be cancelled ${this.rules.cancellationHours} hours before the lesson`,
      );
    }
    const result = await this.lessons.updateOne(
      {
        _id: lesson._id,
        bookings: {
          $elemMatch: { _id: bookingId, status: BookingStatus.Booked },
        },
      },
      {
        $set: {
          'bookings.$[b].status': BookingStatus.Cancelled,
          'bookings.$[b].cancelledAt': now,
        },
        $inc: { bookedCount: -1 },
      },
      { arrayFilters: [{ 'b._id': bookingId }] },
    );
    if (result.modifiedCount === 0) {
      throw new BookingError(
        BookingErrorCode.NotCancellable,
        'Only active bookings can be cancelled',
      );
    }
    return toBookingView(lesson._id, {
      ...booking,
      status: BookingStatus.Cancelled,
      cancelledAt: now,
    });
  }

  async myBookings(studentId: string): Promise<StudentBookingView[]> {
    // $unwind turns the embedded array into one result per booking, then keeps the student's own.
    const rows = await this.lessons
      .aggregate<{
        lesson: Omit<LessonDocument, 'bookings'>;
        booking: EmbeddedBooking;
      }>([
        { $match: { 'bookings.studentId': studentId } },
        { $unwind: '$bookings' },
        { $match: { 'bookings.studentId': studentId } },
        { $sort: { startsAt: 1 } },
        { $limit: 200 },
        {
          $project: {
            booking: '$bookings',
            lesson: { $mergeObjects: ['$$ROOT', { bookings: '$$REMOVE' }] },
          },
        },
      ])
      .toArray();
    return rows.map(({ lesson, booking }) => ({
      ...toBookingView(lesson._id, booking),
      lesson: {
        type: lesson.type,
        startsAt: lesson.startsAt.toISOString(),
        endsAt: lesson.endsAt.toISOString(),
        status: lesson.status,
      },
    }));
  }

  /** Aggregation pipeline: the MongoDB counterpart of the student_progress view. */
  async progress(user: AuthUser, studentId: string): Promise<ProgressView> {
    if (user.role === Role.Student && user.id !== studentId) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const student = await this.users.findOne({
      _id: studentId,
      role: Role.Student,
    });
    if (!student?.studentProfile) {
      throw new BookingError(
        BookingErrorCode.StudentNotFound,
        'Student not found',
      );
    }
    const [counts] = await this.lessons
      .aggregate<{
        drivingCompleted: number;
        theoryCompleted: number;
        noShows: number;
        upcoming: number;
      }>([
        { $match: { 'bookings.studentId': studentId } },
        { $unwind: '$bookings' },
        { $match: { 'bookings.studentId': studentId } },
        {
          $group: {
            _id: null,
            drivingCompleted: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$bookings.status', 'completed'] },
                      { $eq: ['$type', 'driving'] },
                    ],
                  },
                  // Full 45-minute lessons, as the student_progress view counts them (ADR-036).
                  {
                    $floor: {
                      $divide: [
                        { $subtract: ['$endsAt', '$startsAt'] },
                        2_700_000,
                      ],
                    },
                  },
                  0,
                ],
              },
            },
            theoryCompleted: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$bookings.status', 'completed'] },
                      { $eq: ['$type', 'theory'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            noShows: {
              $sum: { $cond: [{ $eq: ['$bookings.status', 'no_show'] }, 1, 0] },
            },
            upcoming: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$bookings.status', 'booked'] },
                      { $gt: ['$startsAt', '$$NOW'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ])
      .toArray();
    return {
      studentId,
      driving: {
        completed: counts?.drivingCompleted ?? 0,
        goal: student.studentProfile.drivingLessonsGoal,
      },
      theory: {
        completed: counts?.theoryCompleted ?? 0,
        goal: student.studentProfile.theoryLessonsGoal,
      },
      noShows: counts?.noShows ?? 0,
      upcoming: counts?.upcoming ?? 0,
    };
  }
}

function toLessonView(doc: Omit<LessonDocument, 'bookings'>): LessonView {
  return {
    id: doc._id,
    type: doc.type,
    status: doc.status,
    startsAt: doc.startsAt.toISOString(),
    endsAt: doc.endsAt.toISOString(),
    capacity: doc.capacity,
    bookedCount: doc.bookedCount,
    seatsLeft: Math.max(doc.capacity - doc.bookedCount, 0),
    location: doc.location,
    transmission: doc.transmission,
    instructor: {
      id: doc.instructor._id,
      firstName: doc.instructor.firstName,
      lastName: doc.instructor.lastName,
    },
  };
}

function toBookingView(lessonId: string, b: EmbeddedBooking): BookingView {
  return {
    id: b._id,
    lessonId,
    studentId: b.studentId,
    status: b.status,
    bookedAt: b.bookedAt.toISOString(),
    cancelledAt: b.cancelledAt ? b.cancelledAt.toISOString() : null,
  };
}
