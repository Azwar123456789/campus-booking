import { DataSource } from 'typeorm';
import { validateEnv } from '../src/config/env.validation';
import { buildDataSourceOptions } from '../src/database/database.options';

/**
 * Proves that the database itself rejects invalid data (ADR-007, ADR-015, ADR-016, ADR-021),
 * independently of any service code. Postgres error codes:
 * 23505 unique_violation · 23514 check_violation · 23P01 exclusion_violation · 23503 foreign_key_violation
 */
describe('Database constraints (e2e)', () => {
  let db: DataSource;
  let instructorId: string;
  let studentId: string;

  const insertUser = async (email: string, role: string): Promise<string> => {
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
    opts: { type?: string; capacity?: number; status?: string } = {},
  ): Promise<string> => {
    const rows: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        opts.type ?? 'driving',
        instructorId,
        startsAt,
        endsAt,
        opts.capacity ?? 1,
        opts.status ?? 'scheduled',
        (opts.type ?? 'driving') === 'driving' ? 'manual' : null,
      ],
    );
    return rows[0].id;
  };

  const insertBooking = (
    lessonId: string,
    status = 'booked',
    cancelledAt: string | null = null,
  ) =>
    db.query(
      `INSERT INTO bookings (lesson_id, student_id, status, cancelled_at) VALUES ($1, $2, $3, $4)`,
      [lessonId, studentId, status, cancelledAt],
    );

  beforeAll(async () => {
    // Constraint tests write invalid rows directly, so they connect as the schema owner.
    db = new DataSource(
      buildDataSourceOptions(validateEnv(process.env), 'migrator'),
    );
    await db.initialize();
  });

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    await db.query(
      'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
    );
    instructorId = await insertUser('instructor@example.com', 'instructor');
    studentId = await insertUser('student@example.com', 'student');
  });

  describe('lessons', () => {
    it('rejects two overlapping lessons for the same instructor', async () => {
      await insertLesson('2030-01-07T08:00Z', '2030-01-07T09:00Z');
      await expect(
        insertLesson('2030-01-07T08:30Z', '2030-01-07T09:30Z'),
      ).rejects.toMatchObject({ code: '23P01' });
    });

    it('allows back-to-back lessons (end time is exclusive)', async () => {
      await insertLesson('2030-01-07T08:00Z', '2030-01-07T09:00Z');
      await expect(
        insertLesson('2030-01-07T09:00Z', '2030-01-07T10:00Z'),
      ).resolves.toBeDefined();
    });

    it('ignores cancelled lessons in the overlap check', async () => {
      await insertLesson('2030-01-07T08:00Z', '2030-01-07T09:00Z', {
        status: 'cancelled',
      });
      await expect(
        insertLesson('2030-01-07T08:00Z', '2030-01-07T09:00Z'),
      ).resolves.toBeDefined();
    });

    it('rejects a lesson that ends before it starts', async () => {
      await expect(
        insertLesson('2030-01-07T09:00Z', '2030-01-07T08:00Z'),
      ).rejects.toMatchObject({ code: '23514' });
    });

    it('requires capacity 1 for driving lessons but allows more for theory', async () => {
      await expect(
        insertLesson('2030-01-07T08:00Z', '2030-01-07T09:00Z', { capacity: 2 }),
      ).rejects.toMatchObject({ code: '23514' });
      await expect(
        insertLesson('2030-01-07T08:00Z', '2030-01-07T10:00Z', {
          type: 'theory',
          capacity: 20,
        }),
      ).resolves.toBeDefined();
    });
  });

  describe('bookings', () => {
    it('allows only one active booking per student and lesson, but rebooking after cancel', async () => {
      const lessonId = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T10:00Z',
        {
          type: 'theory',
          capacity: 20,
        },
      );
      await insertBooking(lessonId);
      await expect(insertBooking(lessonId)).rejects.toMatchObject({
        code: '23505',
      });

      await db.query(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE lesson_id = $1`,
        [lessonId],
      );
      await expect(insertBooking(lessonId)).resolves.toBeDefined();
    });

    it('requires cancelled_at exactly when the booking is cancelled', async () => {
      const lessonId = await insertLesson(
        '2030-01-07T08:00Z',
        '2030-01-07T09:00Z',
      );
      await expect(
        insertBooking(lessonId, 'cancelled', null),
      ).rejects.toMatchObject({
        code: '23514',
      });
      await expect(
        insertBooking(lessonId, 'booked', '2030-01-01T00:00Z'),
      ).rejects.toMatchObject({ code: '23514' });
    });

    it('rejects a booking for a lesson that does not exist', async () => {
      await expect(
        insertBooking('00000000-0000-0000-0000-000000000000'),
      ).rejects.toMatchObject({ code: '23503' });
    });
  });

  describe('users', () => {
    it('stores emails in lower case only, so they are unique regardless of case', async () => {
      await expect(
        insertUser('Student@Example.com', 'student'),
      ).rejects.toMatchObject({
        code: '23514',
      });
      await expect(
        insertUser('student@example.com', 'student'),
      ).rejects.toMatchObject({
        code: '23505',
      });
    });
  });
});
