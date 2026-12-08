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

/** Smiley evaluations, gear type, instructor links, login portals and the admin overview (ADR-035). */
describe('Evaluations and booking portal (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  const PASSWORD = 'Correct-horse-1';
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  let areas: { id: string; code: string }[] = [];
  const http = () => request(app.getHttpServer());
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  const hour = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  const insertUser = async (
    key: string,
    role: string,
    slug: string | null = null,
  ): Promise<void> => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const rows: { id: string }[] = await db.query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name, booking_slug)
       VALUES ($1, $2, $3, $4, 'Test', $5) RETURNING id`,
      [`${key}@example.com`, hash, role, key, slug],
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

  /** A driving lesson with one booking of `anna` in the given state. Returns the booking id. */
  const drivingBooking = async (
    startsInHours: number,
    bookingStatus: string,
    transmission = 'manual',
  ): Promise<string> => {
    const [lesson]: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
       VALUES ('driving', $1, $2, $3, 1, $4, $5) RETURNING id`,
      [
        ids.teacher,
        hour(startsInHours),
        hour(startsInHours + 0.75),
        bookingStatus === 'booked' ? 'scheduled' : 'completed',
        transmission,
      ],
    );
    // As BookingsService does: a driving booking records the gear type the student drives in.
    const [booking]: { id: string }[] = await db.query(
      `INSERT INTO bookings (lesson_id, student_id, status, transmission)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [lesson.id, ids.anna, bookingStatus, transmission],
    );
    return booking.id;
  };

  const allScores = (score: number) =>
    areas.map((a) => ({ areaId: a.id, score }));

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
    await db.query(`DELETE FROM evaluation_areas WHERE code LIKE 'test_%'`);
    await db.query(`UPDATE evaluation_areas SET is_active = true`);
    await Promise.all([app.close(), db.destroy()]);
  });

  beforeEach(async () => {
    await db.query(
      'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
    );
    await db.query(`DELETE FROM evaluation_areas WHERE code LIKE 'test_%'`);
    await db.query(`UPDATE evaluation_areas SET is_active = true`);
    areas = await db.query(
      `SELECT id, code FROM evaluation_areas ORDER BY sort_order`,
    );
    await insertUser('teacher', 'instructor', 'test-teacher');
    await insertUser('other', 'instructor');
    await insertUser('anna', 'student');
    await insertUser('bo', 'student');
    await insertUser('boss', 'admin');
  });

  describe('evaluation areas', () => {
    it('come from the migration: five active areas in a fixed order', async () => {
      const res = await http()
        .get('/api/evaluation-areas')
        .set(auth('anna'))
        .expect(200);
      expect((res.body as { code: string }[]).map((a) => a.code)).toEqual([
        'vehicle_control',
        'traffic_orientation',
        'positioning_manoeuvring',
        'speed_distance',
        'independence_safety',
      ]);
    });

    it('can be added and deactivated by an admin, never by an instructor', async () => {
      await http()
        .post('/api/evaluation-areas')
        .set(auth('teacher'))
        .send({ code: 'test_parking', name: 'Parkering' })
        .expect(403);
      const created = await http()
        .post('/api/evaluation-areas')
        .set(auth('boss'))
        .send({ code: 'test_parking', name: 'Parkering' })
        .expect(201);
      const id = (created.body as { id: string }).id;
      await http()
        .post('/api/evaluation-areas')
        .set(auth('boss'))
        .send({ code: 'test_parking', name: 'Igen' })
        .expect(409);
      await http()
        .patch(`/api/evaluation-areas/${id}`)
        .set(auth('boss'))
        .send({ isActive: false })
        .expect(200);
      const active = await http()
        .get('/api/evaluation-areas')
        .set(auth('boss'))
        .expect(200);
      expect((active.body as { id: string }[]).map((a) => a.id)).not.toContain(
        id,
      );
      const all = await http()
        .get('/api/evaluation-areas?includeInactive=true')
        .set(auth('boss'))
        .expect(200);
      expect((all.body as { id: string }[]).map((a) => a.id)).toContain(id);
    });

    it('keep their wording: the database refuses a rename, whoever asks', async () => {
      await expect(
        db.query(
          `UPDATE evaluation_areas SET name = 'Noget andet' WHERE code = 'vehicle_control'`,
        ),
      ).rejects.toThrow(/cannot be renamed/);
    });
  });

  describe('PUT /api/bookings/:id/evaluation', () => {
    it('stores one smiley per area, and the student sees it', async () => {
      const bookingId = await drivingBooking(-24, 'completed');
      const scores = areas.map((a, i) => ({ areaId: a.id, score: i + 1 }));
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('teacher'))
        .send({ scores, comment: ' Flot rundkørsel ' })
        .expect(200);
      const res = await http()
        .get(`/api/students/${ids.anna}/evaluations`)
        .set(auth('anna'))
        .expect(200);
      const [evaluation] = res.body as {
        bookingId: string;
        comment: string;
        transmission: string;
        scores: { code: string; score: number }[];
      }[];
      expect(evaluation).toMatchObject({
        bookingId,
        comment: 'Flot rundkørsel',
        transmission: 'manual',
      });
      expect(evaluation.scores.map((s) => s.score)).toEqual([1, 2, 3, 4, 5]);
      expect(evaluation.scores[0].code).toBe('vehicle_control');
    });

    it('replaces an earlier evaluation instead of adding a second one', async () => {
      const bookingId = await drivingBooking(-24, 'completed');
      for (const score of [2, 4]) {
        await http()
          .put(`/api/bookings/${bookingId}/evaluation`)
          .set(auth('teacher'))
          .send({ scores: allScores(score) })
          .expect(200);
      }
      const rows: { score: number }[] = await db.query(
        `SELECT score FROM lesson_evaluation_scores WHERE booking_id = $1`,
        [bookingId],
      );
      expect(rows.map((r) => r.score)).toEqual([4, 4, 4, 4, 4]);
    });

    it('is only for completed driving lessons', async () => {
      const upcoming = await drivingBooking(48, 'booked');
      const res = await http()
        .put(`/api/bookings/${upcoming}/evaluation`)
        .set(auth('teacher'))
        .send({ scores: allScores(3) })
        .expect(409);
      expect(res.body).toMatchObject({ error: 'EVALUATION_NOT_ALLOWED' });
    });

    it('is only for the lesson’s own instructor', async () => {
      const bookingId = await drivingBooking(-24, 'completed');
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('other'))
        .send({ scores: allScores(3) })
        .expect(403);
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('anna'))
        .send({ scores: allScores(3) })
        .expect(403);
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('boss'))
        .send({ scores: allScores(3) })
        .expect(200);
    });

    it('needs exactly one score from 1 to 5 for every active area', async () => {
      const bookingId = await drivingBooking(-24, 'completed');
      const missing = await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('teacher'))
        .send({ scores: allScores(3).slice(1) })
        .expect(400);
      expect(missing.body).toMatchObject({ error: 'INVALID_EVALUATION' });
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('teacher'))
        .send({ scores: allScores(6) })
        .expect(400);
      // A deactivated area is no longer asked for, but old evaluations still show it.
      await db.query(
        `UPDATE evaluation_areas SET is_active = false WHERE code = 'speed_distance'`,
      );
      await http()
        .put(`/api/bookings/${bookingId}/evaluation`)
        .set(auth('teacher'))
        .send({
          scores: allScores(3).filter(
            (s) =>
              s.areaId !== areas.find((a) => a.code === 'speed_distance')!.id,
          ),
        })
        .expect(200);
    });

    it('stays private: another student sees nothing', () =>
      http()
        .get(`/api/students/${ids.anna}/evaluations`)
        .set(auth('bo'))
        .expect(404));
  });

  describe('booking portal', () => {
    it('separates the student and the staff login without revealing the role', async () => {
      const login = (key: string, portal: string) =>
        http()
          .post('/api/auth/login')
          .send({ email: `${key}@example.com`, password: PASSWORD, portal });
      const wrong = await login('anna', 'staff').expect(401);
      const wrongPassword = await http()
        .post('/api/auth/login')
        .send({ email: 'anna@example.com', password: 'nope', portal: 'staff' })
        .expect(401);
      expect(wrong.body).toEqual(wrongPassword.body);
      await login('teacher', 'student').expect(401);
      await login('anna', 'student').expect(200);
      await login('teacher', 'staff').expect(200);
      await login('boss', 'staff').expect(200);
    });

    it('lists instructors with their booking link and gear types', async () => {
      await drivingBooking(48, 'booked', 'automatic');
      const res = await http()
        .get('/api/instructors')
        .set(auth('anna'))
        .expect(200);
      expect(res.body).toContainEqual(
        expect.objectContaining({
          id: ids.teacher,
          bookingSlug: 'test-teacher',
          transmissions: ['automatic'],
        }),
      );
    });

    it('filters lessons by gear type', async () => {
      const [lesson]: { id: string }[] = await db.query(
        `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
         VALUES ('driving', $1, $2, $3, 1, 'automatic') RETURNING id`,
        [ids.teacher, hour(30), hour(31)],
      );
      await db.query(
        `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
         VALUES ('driving', $1, $2, $3, 1, 'manual')`,
        [ids.teacher, hour(32), hour(33)],
      );
      const [both]: { id: string }[] = await db.query(
        `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
         VALUES ('driving', $1, $2, $3, 1, 'both') RETURNING id`,
        [ids.teacher, hour(34), hour(35)],
      );
      const res = await http()
        .get('/api/lessons?type=driving&transmission=automatic')
        .set(auth('anna'))
        .expect(200);
      // A slot offering both gear types is found under either.
      expect(
        (res.body as { items: { id: string }[] }).items.map((l) => l.id),
      ).toEqual([lesson.id, both.id]);
    });

    describe('student booking of driving slots', () => {
      // 09:00 UTC is 10:00 or 11:00 in Denmark; 05:00 UTC is 06:00 or 07:00.
      const dayAhead = (utcHour: number) => {
        const d = new Date();
        d.setUTCDate(d.getUTCDate() + 3);
        d.setUTCHours(utcHour, 0, 0, 0);
        return d;
      };
      const slot = async (utcHour: number, gear: string): Promise<string> => {
        const start = dayAhead(utcHour);
        const [row]: { id: string }[] = await db.query(
          `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
           VALUES ('driving', $1, $2, $3, 1, $4) RETURNING id`,
          [ids.teacher, start, new Date(start.getTime() + 90 * 60_000), gear],
        );
        return row.id;
      };
      const book = (lessonId: string, who: string, transmission?: string) =>
        http()
          .post(`/api/lessons/${lessonId}/bookings`)
          .set(auth(who))
          .send(transmission ? { transmission } : {});

      it('needs a gear choice when the slot offers both, and stores it', async () => {
        const id = await slot(9, 'both');
        const missing = await book(id, 'anna').expect(400);
        expect(missing.body).toMatchObject({ error: 'GEAR_REQUIRED' });
        const ok = await book(id, 'anna', 'automatic').expect(201);
        expect(ok.body).toMatchObject({ transmission: 'automatic' });
        // One slot, one car at a time: the other gear type is now taken too.
        const other = await book(id, 'bo', 'manual').expect(409);
        expect(other.body).toMatchObject({ error: 'LESSON_FULL' });
      });

      it('takes the slot’s own gear type and refuses the other one', async () => {
        const id = await slot(9, 'manual');
        const wrong = await book(id, 'anna', 'automatic').expect(409);
        expect(wrong.body).toMatchObject({ error: 'GEAR_NOT_OFFERED' });
        const ok = await book(id, 'anna').expect(201);
        expect(ok.body).toMatchObject({ transmission: 'manual' });
      });

      it('lets students book only from 08:00 to 17:00 Danish time', async () => {
        const early = await slot(5, 'manual');
        const res = await book(early, 'anna').expect(409);
        expect(res.body).toMatchObject({ error: 'OUTSIDE_STUDENT_HOURS' });
      });
    });

    it('creates driving lessons in a manual car unless told otherwise, and never gives theory a gear', async () => {
      const driving = await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send({
          type: 'driving',
          startsAt: hour(50),
          endsAt: hour(51),
          capacity: 1,
        })
        .expect(201);
      expect(driving.body).toMatchObject({ transmission: 'manual' });
      await http()
        .post('/api/lessons')
        .set(auth('teacher'))
        .send({
          type: 'theory',
          startsAt: hour(60),
          endsAt: hour(62),
          capacity: 10,
          transmission: 'automatic',
        })
        .expect(400);
    });

    it('gives admins an overview and nobody else', async () => {
      await drivingBooking(-24, 'completed');
      await drivingBooking(30, 'booked');
      await http().get('/api/admin/overview').set(auth('teacher')).expect(403);
      const res = await http()
        .get('/api/admin/overview')
        .set(auth('boss'))
        .expect(200);
      expect(res.body).toMatchObject({
        students: { active: 2, inactive: 0 },
        instructors: 2,
        next7Days: { drivingSlots: 1, drivingBooked: 1, occupancyPct: 100 },
        last30Days: { completed: 1 },
      });
      const students = await http()
        .get('/api/admin/students')
        .set(auth('boss'))
        .expect(200);
      expect(students.body).toMatchObject({ page: 1, hasMore: false });
      expect((students.body as { items: unknown[] }).items).toHaveLength(2);
      // Paginated and searchable like every list (DB19); % in the search is a literal, not a wildcard.
      const page = await http()
        .get('/api/admin/students?limit=1&search=ann')
        .set(auth('boss'))
        .expect(200);
      expect(page.body).toMatchObject({ hasMore: false });
      expect(
        (page.body as { items: { email: string }[] }).items.map((s) => s.email),
      ).toEqual(['anna@example.com']);
      const wildcard = await http()
        .get('/api/admin/students?search=%25')
        .set(auth('boss'))
        .expect(200);
      expect((wildcard.body as { items: unknown[] }).items).toHaveLength(0);
      await http()
        .get('/api/admin/students?limit=500')
        .set(auth('boss'))
        .expect(400);
    });
  });
});
