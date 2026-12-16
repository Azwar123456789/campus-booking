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

/**
 * The instructor's tools: create a lesson booked for a student, repeat and edit lessons, book a free
 * slot for a student, find students and open their profile. Checks the rules (overlap, double booking,
 * all-or-nothing) and who may do what.
 */
describe('Instructor tools (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  const PASSWORD = 'Correct-horse-1';
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  // A Monday far ahead, so "now" never interferes. 09:00 and 19:00 Danish time (UTC+1 in January).
  const MON_09 = '2030-01-07T08:00:00.000Z';
  const MON_1030 = '2030-01-07T09:30:00.000Z';
  const MON_19 = '2030-01-07T18:00:00.000Z';
  const MON_2030 = '2030-01-07T19:30:00.000Z';
  const plusDays = (iso: string, days: number) =>
    new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();

  const insertUser = async (
    key: string,
    role: string,
    phone: string | null = null,
  ): Promise<void> => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const rows: { id: string }[] = await db.query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name, phone)
       VALUES ($1, $2, $3, $4, 'Test', $5) RETURNING id`,
      [`${key}@example.com`, hash, role, key, phone],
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

  const driving = (startsAt: string, endsAt: string, extra = {}) => ({
    type: 'driving',
    startsAt,
    endsAt,
    capacity: 1,
    transmission: 'manual',
    ...extra,
  });
  const count = async (sql: string, params: unknown[] = []) =>
    Number((await db.query<{ n: string }[]>(sql, params))[0].n);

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
    await insertUser('anna', 'student', '+45 11223344');
    await insertUser('bo', 'student');
    await insertUser('boss', 'admin');
  });

  describe('POST /api/lessons with studentId (book directly)', () => {
    it('creates the lesson and the booking together', async () => {
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { studentId: ids.anna }))
        .expect(201);
      expect(res.body).toMatchObject({
        createdCount: 1,
        bookedCount: 1,
        bookedFor: { id: ids.anna },
      });
      const mine = await http()
        .get('/api/bookings')
        .set(auth('anna'))
        .expect(200);
      expect(mine.body).toHaveLength(1);
    });

    it('lets staff book outside the students’ own booking hours', () =>
      http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_19, MON_2030, { studentId: ids.anna }))
        .expect(201));

    it('creates nothing when the student already has a lesson then', async () => {
      await http()
        .post('/api/lessons')
        .set(auth('other'))
        .send(driving(MON_09, MON_1030, { studentId: ids.anna }))
        .expect(201);
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { studentId: ids.anna }))
        .expect(409);
      expect(res.body).toMatchObject({ error: 'STUDENT_OVERLAP' });
      expect(
        await count(
          'SELECT count(*) AS n FROM lessons WHERE instructor_id = $1',
          [ids.teacher],
        ),
      ).toBe(0);
    });

    it('refuses an instructor (not a student) as studentId', async () => {
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { studentId: ids.other }))
        .expect(403);
      expect(res.body).toMatchObject({ error: 'NOT_A_STUDENT' });
    });
  });

  describe('POST /api/lessons with repeatWeeks', () => {
    it('creates the lesson and the following weeks', async () => {
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { repeatWeeks: 2 }))
        .expect(201);
      expect(res.body).toMatchObject({ createdCount: 3, bookedFor: null });
      expect(
        await count(
          'SELECT count(*) AS n FROM lessons WHERE instructor_id = $1',
          [ids.teacher],
        ),
      ).toBe(3);
    });

    it('creates none of them if one week overlaps (all or nothing)', async () => {
      await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(plusDays(MON_09, 14), plusDays(MON_1030, 14)))
        .expect(201);
      const res = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { repeatWeeks: 3 }))
        .expect(409);
      expect(res.body).toMatchObject({ error: 'INSTRUCTOR_OVERLAP' });
      expect(
        await count(
          'SELECT count(*) AS n FROM lessons WHERE instructor_id = $1',
          [ids.teacher],
        ),
      ).toBe(1);
    });

    it('does not combine a repeat with a student', () =>
      http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(
          driving(MON_09, MON_1030, { repeatWeeks: 1, studentId: ids.anna }),
        )
        .expect(400));
  });

  describe('PATCH /api/lessons/:id', () => {
    const create = async (
      who = 'teacher',
      startsAt = MON_09,
      endsAt = MON_1030,
    ) =>
      (
        (
          await http()
            .post('/api/lessons')
            .set(auth(who))
            .send(driving(startsAt, endsAt))
            .expect(201)
        ).body as { id: string }
      ).id;

    it('moves a free lesson and changes the place', async () => {
      const id = await create();
      const res = await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('teacher'))
        .send({ startsAt: MON_19, endsAt: MON_2030, location: 'Køge st.' })
        .expect(200);
      expect(res.body).toMatchObject({
        startsAt: MON_19,
        endsAt: MON_2030,
        location: 'Køge st.',
      });
    });

    it('refuses to change a booked lesson', async () => {
      const id = await create();
      await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('anna'))
        .send({})
        .expect(201);
      const res = await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('teacher'))
        .send({ location: 'Andet sted' })
        .expect(409);
      expect(res.body).toMatchObject({ error: 'LESSON_HAS_BOOKINGS' });
    });

    it('refuses a move onto another of the instructor’s lessons', async () => {
      const id = await create();
      await create('teacher', MON_19, MON_2030);
      const res = await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('teacher'))
        .send({ startsAt: MON_19, endsAt: MON_2030 })
        .expect(409);
      expect(res.body).toMatchObject({ error: 'INSTRUCTOR_OVERLAP' });
    });

    it('lets only the lesson’s instructor or an admin change it', async () => {
      const id = await create();
      await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('other'))
        .send({ location: 'x' })
        .expect(403);
      await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('anna'))
        .send({ location: 'x' })
        .expect(403);
      await http()
        .patch(`/api/lessons/${id}`)
        .set(auth('boss'))
        .send({ location: 'x' })
        .expect(200);
    });
  });

  describe('POST /api/lessons/:id/bookings by staff', () => {
    const freeSlot = async (who = 'teacher') =>
      (
        (
          await http()
            .post('/api/lessons')
            .set(auth(who))
            .send(driving(MON_09, MON_1030))
            .expect(201)
        ).body as { id: string }
      ).id;

    it('books an own free slot for a student', async () => {
      const id = await freeSlot();
      await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('teacher'))
        .send({ studentId: ids.anna })
        .expect(201);
      const res = await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('teacher'))
        .send({ studentId: ids.bo })
        .expect(409);
      expect(res.body).toMatchObject({ error: 'LESSON_FULL' });
    });

    it('refuses another instructor’s lesson and a missing studentId', async () => {
      const id = await freeSlot('other');
      const res = await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('teacher'))
        .send({ studentId: ids.anna })
        .expect(403);
      expect(res.body).toMatchObject({ error: 'NOT_YOUR_LESSON' });
      // Staff without studentId would book for themself: refused like before (auth.e2e-spec.ts).
      const self = await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('other'))
        .send({})
        .expect(403);
      expect(self.body).toMatchObject({ error: 'NOT_A_STUDENT' });
    });

    it('ignores studentId from a student: they always book for themself', async () => {
      const id = await freeSlot();
      await http()
        .post(`/api/lessons/${id}/bookings`)
        .set(auth('anna'))
        .send({ studentId: ids.bo })
        .expect(201);
      expect(
        await count(
          'SELECT count(*) AS n FROM bookings WHERE student_id = $1',
          [ids.anna],
        ),
      ).toBe(1);
      expect(
        await count(
          'SELECT count(*) AS n FROM bookings WHERE student_id = $1',
          [ids.bo],
        ),
      ).toBe(0);
    });
  });

  describe('GET /api/students and /api/students/:id/profile', () => {
    it('finds students by name, e-mail and phone number', async () => {
      for (const search of ['anna', 'anna@example', '11223344']) {
        const res = await http()
          .get(`/api/students?search=${encodeURIComponent(search)}`)
          .set(auth('teacher'))
          .expect(200);
        const items = (res.body as { items: { id: string }[] }).items;
        expect(items.map((s) => s.id)).toEqual([ids.anna]);
      }
    });

    it('mine=true lists only students with a lesson with this instructor', async () => {
      await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { studentId: ids.anna }))
        .expect(201);
      const res = await http()
        .get('/api/students?mine=true')
        .set(auth('teacher'))
        .expect(200);
      const items = (res.body as { items: { id: string }[] }).items;
      expect(items.map((s) => s.id)).toEqual([ids.anna]);
    });

    it('shows the profile with contact details and lessons', async () => {
      await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send(driving(MON_09, MON_1030, { studentId: ids.anna }))
        .expect(201);
      const res = await http()
        .get(`/api/students/${ids.anna}/profile`)
        .set(auth('teacher'))
        .expect(200);
      expect(res.body).toMatchObject({
        id: ids.anna,
        email: 'anna@example.com',
        phone: '+45 11223344',
        drivingLessonsGoal: 20,
        lessons: [{ bookingStatus: 'booked', type: 'driving' }],
      });
    });

    it('keeps student data from students and unknown ids', async () => {
      await http().get('/api/students').set(auth('anna')).expect(403);
      await http()
        .get(`/api/students/${ids.bo}/profile`)
        .set(auth('anna'))
        .expect(403);
      await http()
        .get(`/api/students/${ids.teacher}/profile`)
        .set(auth('teacher'))
        .expect(404);
    });
  });
});
