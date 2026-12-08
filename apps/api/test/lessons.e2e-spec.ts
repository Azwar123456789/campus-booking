import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { validateEnv } from '../src/config/env.validation';
import { buildDataSourceOptions } from '../src/database/database.options';

/** Lessons, completion (one transaction over two tables), notes and progress over HTTP (ADR-029). */
describe('Lessons and progress (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  const PASSWORD = 'Correct-horse-1';
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  const hour = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  const insertUser = async (key: string, role: string): Promise<void> => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const rows: { id: string }[] = await db.query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name)
       VALUES ($1, $2, $3, $4, 'Test') RETURNING id`,
      [`${key}@example.com`, hash, role, key],
    );
    ids[key] = rows[0].id;
    if (role === 'student') {
      await db.query(
        `INSERT INTO student_profiles (user_id, driving_lessons_goal, theory_lessons_goal) VALUES ($1, 20, 29)`,
        [ids[key]],
      );
    }
    const res = await http()
      .post('/api/auth/login')
      .send({ email: `${key}@example.com`, password: PASSWORD });
    tokens[key] = (res.body as { accessToken: string }).accessToken;
  };

  const insertLesson = async (
    startsInHours: number,
    opts: { type?: string; capacity?: number; instructor?: string } = {},
  ): Promise<string> => {
    const rows: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        opts.type ?? 'theory',
        ids[opts.instructor ?? 'teacher'],
        hour(startsInHours),
        hour(startsInHours + 1),
        opts.capacity ?? 10,
        opts.type === 'driving' ? 'manual' : null,
      ],
    );
    return rows[0].id;
  };

  const book = (lessonId: string, student: string) =>
    db.query<{ id: string }[]>(
      `INSERT INTO bookings (lesson_id, student_id) VALUES ($1, $2) RETURNING id`,
      [lessonId, ids[student]],
    );

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    db = new DataSource(
      buildDataSourceOptions(validateEnv(process.env), 'migrator'),
    );
    await db.initialize();
  });

  afterAll(async () => {
    await Promise.all([app.close(), db.destroy()]);
  });

  beforeEach(async () => {
    await db.query(
      'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
    );
    await insertUser('teacher', 'instructor');
    await insertUser('other', 'instructor');
    await insertUser('anna', 'student');
    await insertUser('bo', 'student');
    await insertUser('boss', 'admin');
  });

  describe('GET /api/lessons', () => {
    it('paginates and says whether there is a next page', async () => {
      for (let h = 2; h <= 6; h++) await insertLesson(h);
      const res = await http()
        .get('/api/lessons?limit=2&page=2')
        .set(auth('anna'))
        .expect(200);
      expect(res.body).toMatchObject({ page: 2, limit: 2, hasMore: true });
      expect((res.body as { items: unknown[] }).items).toHaveLength(2);
      const last = await http()
        .get('/api/lessons?limit=2&page=3')
        .set(auth('anna'))
        .expect(200);
      expect(last.body).toMatchObject({ hasMore: false });
      expect((last.body as { items: unknown[] }).items).toHaveLength(1);
    });

    it('never returns unlimited data (limit max 100)', () =>
      http().get('/api/lessons?limit=500').set(auth('anna')).expect(400));

    it('shows students only bookable lessons and filters full ones', async () => {
      const full = await insertLesson(3, { type: 'driving', capacity: 1 });
      await book(full, 'bo');
      await insertLesson(-3); // in the past
      const open = await insertLesson(4);
      const res = await http()
        .get('/api/lessons?onlyAvailable=true')
        .set(auth('anna'))
        .expect(200);
      const items = (res.body as { items: { id: string; seatsLeft: number }[] })
        .items;
      expect(items.map((l) => l.id)).toEqual([open]);
      expect(items[0].seatsLeft).toBe(10);
    });
  });

  describe('POST /api/lessons', () => {
    const body = {
      type: 'driving',
      startsAt: hour(48),
      endsAt: hour(49),
      capacity: 1,
    };

    it('lets an instructor create their own lesson', async () => {
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(body)
        .expect(201);
      expect(res.body).toMatchObject({
        instructor: { id: ids.teacher },
        seatsLeft: 1,
      });
    });

    it('turns the EXCLUDE constraint into 409 INSTRUCTOR_OVERLAP', async () => {
      await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(body)
        .expect(201);
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send({ ...body, startsAt: hour(48.5), endsAt: hour(49.5) })
        .expect(409);
      expect(res.body).toMatchObject({ error: 'INSTRUCTOR_OVERLAP' });
    });

    it('turns a CHECK violation into 400 (driving lesson with 2 seats)', async () => {
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send({ ...body, capacity: 2 })
        .expect(400);
      expect(res.body).toMatchObject({ error: 'INVALID_LESSON' });
    });

    it('forbids students (403)', () =>
      http().post('/api/lessons').set(auth('anna')).send(body).expect(403));
  });

  describe('completion, notes and progress', () => {
    it('completes the lesson and all bookings in one transaction', async () => {
      const lesson = await insertLesson(-2);
      await book(lesson, 'anna');
      await book(lesson, 'bo');

      const res = await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('teacher'))
        .send({ noShowStudentIds: [ids.bo] })
        .expect(200);

      expect(res.body).toEqual({ lessonId: lesson, completed: 1, noShow: 1 });
      const rows: { status: string }[] = await db.query(
        `SELECT status FROM lessons WHERE id = $1`,
        [lesson],
      );
      expect(rows[0].status).toBe('completed');
      await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('teacher'))
        .expect(409);
    });

    it('refuses lessons that have not started, and other instructors', async () => {
      const lesson = await insertLesson(5);
      await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('teacher'))
        .expect(409);
      const res = await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('other'))
        .expect(403);
      expect(res.body).toMatchObject({ error: 'NOT_YOUR_LESSON' });
    });

    it('accepts notes after the lesson and counts progress from the view', async () => {
      const lesson = await insertLesson(-2, { type: 'driving', capacity: 1 });
      const [booking] = await book(lesson, 'anna');
      await http()
        .put(`/api/lessons/${lesson}/bookings/${booking.id}/note`)
        .set(auth('teacher'))
        .send({ note: 'Good mirror checks' })
        .expect(409); // not completed yet
      await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('teacher'))
        .expect(200);
      await http()
        .put(`/api/lessons/${lesson}/bookings/${booking.id}/note`)
        .set(auth('teacher'))
        .send({ note: 'Good mirror checks' })
        .expect(200);

      const progress = await http()
        .get(`/api/students/${ids.anna}/progress`)
        .set(auth('anna'))
        .expect(200);
      expect(progress.body).toMatchObject({
        driving: { completed: 1, goal: 20 },
        theory: { completed: 0, goal: 29 },
      });
      await http()
        .get(`/api/students/${ids.bo}/progress`)
        .set(auth('anna'))
        .expect(404);
    });

    it('counts driving progress in 45-minute lessons: a 90-minute booking is two (ADR-036)', async () => {
      const [lesson]: { id: string }[] = await db.query(
        `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
         VALUES ('driving', $1, $2, $3, 1, 'completed', 'manual') RETURNING id`,
        [ids.teacher, hour(-5), hour(-3.5)],
      );
      await db.query(
        `INSERT INTO bookings (lesson_id, student_id, status, transmission) VALUES ($1, $2, 'completed', 'manual')`,
        [lesson.id, ids.anna],
      );
      const progress = await http()
        .get(`/api/students/${ids.anna}/progress`)
        .set(auth('anna'))
        .expect(200);
      expect(progress.body).toMatchObject({
        driving: { completed: 2, goal: 20 },
      });
    });

    it('shows the staff calendar with participants, also after completion', async () => {
      const lesson = await insertLesson(-2, { type: 'driving', capacity: 1 });
      await book(lesson, 'anna');
      await http()
        .post(`/api/lessons/${lesson}/completion`)
        .set(auth('teacher'))
        .expect(200);
      const query = `from=${encodeURIComponent(hour(-24))}&to=${encodeURIComponent(hour(24))}`;
      const own = await http()
        .get(`/api/lessons/calendar?${query}`)
        .set(auth('teacher'))
        .expect(200);
      const calendar = own.body as {
        id: string;
        status: string;
        bookedCount: number;
        participants: { status: string; student: { id: string } }[];
      }[];
      expect(calendar).toHaveLength(1);
      expect(calendar[0]).toMatchObject({
        id: lesson,
        status: 'completed',
        bookedCount: 0,
      });
      expect(
        calendar[0].participants.map((p) => [p.status, p.student.id]),
      ).toEqual([['completed', ids.anna]]);
      // Another instructor sees only their own (empty) calendar, whatever instructorId they send.
      const other = await http()
        .get(`/api/lessons/calendar?${query}&instructorId=${ids.teacher}`)
        .set(auth('other'))
        .expect(200);
      expect(other.body).toEqual([]);
      await http()
        .get(`/api/lessons/calendar?${query}`)
        .set(auth('anna'))
        .expect(403);
      await http()
        .get(
          `/api/lessons/calendar?from=${encodeURIComponent(hour(0))}&to=${encodeURIComponent(hour(24 * 20))}`,
        )
        .set(auth('boss'))
        .expect(400);
    });

    it('cancels a future lesson and its bookings together', async () => {
      const lesson = await insertLesson(30);
      await book(lesson, 'anna');
      const res = await http()
        .post(`/api/lessons/${lesson}/cancellation`)
        .set(auth('boss'))
        .expect(200);
      expect(res.body).toEqual({ lessonId: lesson, cancelledBookings: 1 });
      const rows: { status: string; cancelled_at: Date | null }[] =
        await db.query(
          `SELECT status, cancelled_at FROM bookings WHERE lesson_id = $1`,
          [lesson],
        );
      expect(rows[0].status).toBe('cancelled');
      expect(rows[0].cancelled_at).not.toBeNull();
    });
  });
});
