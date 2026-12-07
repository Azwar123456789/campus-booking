import { DataSource } from 'typeorm';
import { BookingError, BookingErrorCode } from '../src/bookings/booking-errors';
import { BookingsService } from '../src/bookings/bookings.service';
import { validateEnv } from '../src/config/env.validation';
import { buildDataSourceOptions } from '../src/database/database.options';

/**
 * The booking transaction against the real test database (ADR-007, ADR-016, ADR-019).
 * The concurrency tests fire requests in parallel with Promise.all; each call is its own
 * transaction on its own pooled connection, exactly like simultaneous HTTP requests.
 */
describe('BookingsService (e2e)', () => {
  let db: DataSource;
  let appDb: DataSource;
  let service: BookingsService;
  let instructorId: string;
  let otherInstructorId: string;

  // A fixed "now" far before the lessons, so the tests never depend on today's date.
  const NOW = new Date('2030-01-01T08:00:00Z');
  const rules = { cancellationHours: 24, maxActiveDriving: 3 };

  const insertUser = async (
    email: string,
    role = 'student',
  ): Promise<string> => {
    const rows: { id: string }[] = await db.query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name)
       VALUES ($1, 'x', $2, 'Test', 'Person') RETURNING id`,
      [email, role],
    );
    return rows[0].id;
  };

  const insertLesson = async (
    startsAt: string,
    endsAt: string,
    opts: {
      type?: string;
      capacity?: number;
      status?: string;
      instructor?: string;
    } = {},
  ): Promise<string> => {
    const rows: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        opts.type ?? 'driving',
        opts.instructor ?? instructorId,
        startsAt,
        endsAt,
        opts.capacity ?? 1,
        opts.status ?? 'scheduled',
        (opts.type ?? 'driving') === 'driving' ? 'manual' : null,
      ],
    );
    return rows[0].id;
  };

  const errorCode = (result: PromiseSettledResult<unknown>): string | null =>
    result.status === 'rejected' && result.reason instanceof BookingError
      ? result.reason.code
      : null;

  const activeBookings = async (lessonId: string): Promise<number> => {
    const rows: { count: string }[] = await db.query(
      `SELECT count(*) AS count FROM bookings WHERE lesson_id = $1 AND status = 'booked'`,
      [lessonId],
    );
    return Number(rows[0].count);
  };

  beforeAll(async () => {
    const env = validateEnv(process.env);
    // Test data is set up as the schema owner; the service runs with the API's own login, which
    // proves that the app's limited privileges (ADR-028) are enough for SELECT ... FOR UPDATE.
    db = new DataSource(buildDataSourceOptions(env, 'migrator'));
    appDb = new DataSource(buildDataSourceOptions(env, 'app'));
    await Promise.all([db.initialize(), appDb.initialize()]);
    service = new BookingsService(appDb, rules);
  });

  afterAll(async () => {
    await Promise.all([db.destroy(), appDb.destroy()]);
  });

  beforeEach(async () => {
    await db.query(
      'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
    );
    instructorId = await insertUser('instructor@example.com', 'instructor');
    otherInstructorId = await insertUser(
      'instructor2@example.com',
      'instructor',
    );
  });

  describe('business rules', () => {
    it('books a free lesson', async () => {
      const student = await insertUser('s1@example.com');
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );

      const booking = await service.book(student, lesson, NOW);

      expect(booking).toMatchObject({
        lessonId: lesson,
        studentId: student,
        status: 'booked',
      });
    });

    it('rejects a lesson that is full', async () => {
      const [a, b] = [
        await insertUser('a@example.com'),
        await insertUser('b@example.com'),
      ];
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      await service.book(a, lesson, NOW);

      await expect(service.book(b, lesson, NOW)).rejects.toMatchObject({
        code: BookingErrorCode.LessonFull,
      });
    });

    it('rejects booking the same lesson twice', async () => {
      const student = await insertUser('s1@example.com');
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T10:00Z',
        {
          type: 'theory',
          capacity: 10,
        },
      );
      await service.book(student, lesson, NOW);

      await expect(service.book(student, lesson, NOW)).rejects.toMatchObject({
        code: BookingErrorCode.AlreadyBooked,
      });
    });

    it('rejects a lesson that overlaps another booking of the same student', async () => {
      const student = await insertUser('s1@example.com');
      const first = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const overlapping = await insertLesson(
        '2030-01-07T08:30Z',
        '2030-01-07T09:30Z',
        {
          instructor: otherInstructorId,
        },
      );
      await service.book(student, first, NOW);

      await expect(
        service.book(student, overlapping, NOW),
      ).rejects.toMatchObject({
        code: BookingErrorCode.StudentOverlap,
      });
    });

    it('allows back-to-back lessons', async () => {
      const student = await insertUser('s1@example.com');
      const first = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const next = await insertLesson('2030-01-07T09:00Z', '2030-01-07T10:00Z');
      await service.book(student, first, NOW);

      await expect(service.book(student, next, NOW)).resolves.toBeDefined();
    });

    it('rejects cancelled lessons and lessons that have started', async () => {
      const student = await insertUser('s1@example.com');
      const cancelled = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
        {
          status: 'cancelled',
        },
      );
      const past = await insertLesson('2029-12-31T08:00Z', '2029-12-31T09:00Z');

      await expect(service.book(student, cancelled, NOW)).rejects.toMatchObject(
        {
          code: BookingErrorCode.LessonNotBookable,
        },
      );
      await expect(service.book(student, past, NOW)).rejects.toMatchObject({
        code: BookingErrorCode.LessonInPast,
      });
    });

    it('rejects instructors as students', async () => {
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
        {
          instructor: otherInstructorId,
        },
      );

      await expect(
        service.book(instructorId, lesson, NOW),
      ).rejects.toMatchObject({
        code: BookingErrorCode.NotAStudent,
      });
    });

    it('limits the number of upcoming driving lessons (ADR-018)', async () => {
      const student = await insertUser('s1@example.com');
      for (let day = 7; day <= 9; day++) {
        const lesson = await insertLesson(
          `2030-01-0${day}T08:00Z`,
          `2030-01-0${day}T09:00Z`,
        );
        await service.book(student, lesson, NOW);
      }
      const fourth = await insertLesson(
        '2030-01-10T08:00Z',
        '2030-01-10T09:00Z',
      );

      await expect(service.book(student, fourth, NOW)).rejects.toMatchObject({
        code: BookingErrorCode.MaxActiveDriving,
      });
    });
  });

  describe('cancellation', () => {
    it('cancels in time, and the student can book again afterwards', async () => {
      const student = await insertUser('s1@example.com');
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const booking = await service.book(student, lesson, NOW);

      const cancelled = await service.cancel(student, booking.id, NOW);

      expect(cancelled).toMatchObject({ status: 'cancelled' });
      expect(cancelled.cancelledAt).toEqual(NOW);
      await expect(service.book(student, lesson, NOW)).resolves.toBeDefined();
    });

    it('rejects a cancellation less than 24 hours before the lesson', async () => {
      const student = await insertUser('s1@example.com');
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const booking = await service.book(student, lesson, NOW);

      await expect(
        service.cancel(student, booking.id, new Date('2030-01-06T09:00Z')),
      ).rejects.toMatchObject({ code: BookingErrorCode.CancellationTooLate });
    });

    it("hides other students' bookings", async () => {
      const [owner, other] = [
        await insertUser('a@example.com'),
        await insertUser('b@example.com'),
      ];
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const booking = await service.book(owner, lesson, NOW);

      await expect(
        service.cancel(other, booking.id, NOW),
      ).rejects.toMatchObject({
        code: BookingErrorCode.BookingNotFound,
      });
    });
  });

  describe('concurrency (ADR-016)', () => {
    it('never overbooks: 8 students race for a theory class with 3 seats', async () => {
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T10:00Z',
        {
          type: 'theory',
          capacity: 3,
        },
      );
      const students = await Promise.all(
        Array.from({ length: 8 }, (_, i) => insertUser(`race${i}@example.com`)),
      );

      const results = await Promise.allSettled(
        students.map((s) => service.book(s, lesson, NOW)),
      );

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
      expect(
        results.filter((r) => errorCode(r) === BookingErrorCode.LessonFull),
      ).toHaveLength(5);
      expect(await activeBookings(lesson)).toBe(3);
    });

    it('lets only one of two students get the same driving lesson', async () => {
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const [a, b] = [
        await insertUser('a@example.com'),
        await insertUser('b@example.com'),
      ];

      const results = await Promise.allSettled([
        service.book(a, lesson, NOW),
        service.book(b, lesson, NOW),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(await activeBookings(lesson)).toBe(1);
    });

    it('stops one student from booking two overlapping lessons at the same time', async () => {
      // Different lessons = different lesson locks. Only the student lock serialises these.
      const student = await insertUser('s1@example.com');
      const first = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      const second = await insertLesson(
        '2030-01-07T08:30Z',
        '2030-01-07T09:30Z',
        {
          instructor: otherInstructorId,
        },
      );

      const results = await Promise.allSettled([
        service.book(student, first, NOW),
        service.book(student, second, NOW),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.map(errorCode)).toContain(BookingErrorCode.StudentOverlap);
    });

    it('stops a double click from creating two bookings', async () => {
      const student = await insertUser('s1@example.com');
      const lesson = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T10:00Z',
        {
          type: 'theory',
          capacity: 10,
        },
      );

      const results = await Promise.allSettled([
        service.book(student, lesson, NOW),
        service.book(student, lesson, NOW),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.map(errorCode)).toContain(BookingErrorCode.AlreadyBooked);
      expect(await activeBookings(lesson)).toBe(1);
    });
  });
});
