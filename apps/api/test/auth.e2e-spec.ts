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
 * Login, the global guards and the booking endpoints over HTTP (ADR-005, ADR-017).
 * 401 = not logged in or invalid token · 403 = logged in, wrong role.
 */
describe('Auth and booking endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let lessonId: string;

  const PASSWORD = 'Correct-horse-1';
  const http = () => request(app.getHttpServer());

  const insertUser = async (
    email: string,
    role: string,
    isActive = true,
  ): Promise<string> => {
    // Cost 4 keeps tests fast; production uses 12.
    const hash = await bcrypt.hash(PASSWORD, 4);
    const rows: { id: string }[] = await db.query(
      `INSERT INTO users (email, password_hash, role, first_name, last_name, is_active)
       VALUES ($1, $2, $3, 'Test', 'Person', $4) RETURNING id`,
      [email, hash, role, isActive],
    );
    return rows[0].id;
  };

  const tokenFor = async (email: string): Promise<string> => {
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    // The API itself runs as the app login, which may not TRUNCATE. Test setup uses the owner.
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
    const instructorId = await insertUser('teacher@example.com', 'instructor');
    await insertUser('student@example.com', 'student');
    await insertUser('student2@example.com', 'student');
    await insertUser('gone@example.com', 'student', false);
    const rows: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, transmission)
       VALUES ('driving', $1, '2030-01-07T08:00Z', '2030-01-07T09:00Z', 1, 'manual') RETURNING id`,
      [instructorId],
    );
    lessonId = rows[0].id;
  });

  describe('POST /api/auth/login', () => {
    it('returns a token and the user without the password hash', async () => {
      const res = await http()
        .post('/api/auth/login')
        .send({ email: 'Student@Example.com ', password: PASSWORD })
        .expect(200);

      const body = res.body as { accessToken: string; user: object };
      expect(body.accessToken.split('.')).toHaveLength(3);
      expect(body.user).toMatchObject({
        email: 'student@example.com',
        role: 'student',
      });
      expect(body.user).not.toHaveProperty('passwordHash');
    });

    it.each([
      ['wrong password', 'student@example.com', 'wrong-password'],
      ['unknown email', 'nobody@example.com', PASSWORD],
      ['deactivated user', 'gone@example.com', PASSWORD],
    ])('gives the same 401 for %s', async (_case, email, password) => {
      const res = await http()
        .post('/api/auth/login')
        .send({ email, password })
        .expect(401);
      expect((res.body as { message: string }).message).toBe(
        'Invalid email or password',
      );
    });

    it('rejects invalid input with 400', () =>
      http()
        .post('/api/auth/login')
        .send({ email: 'not-an-email' })
        .expect(400));
  });

  describe('guards', () => {
    it('requires a token (401)', () => http().get('/api/auth/me').expect(401));

    it('rejects a tampered token (401)', async () => {
      const token = await tokenFor('student@example.com');
      const [header, , signature] = token.split('.');
      const fakePayload = Buffer.from(
        JSON.stringify({
          sub: '00000000-0000-0000-0000-000000000000',
          role: 'admin',
        }),
      ).toString('base64url');
      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${header}.${fakePayload}.${signature}`)
        .expect(401);
    });

    it('returns the current user with a valid token', async () => {
      const token = await tokenFor('student@example.com');
      const res = await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body).toMatchObject({ email: 'student@example.com' });
    });

    it('keeps /api/health public', () => http().get('/api/health').expect(200));

    it('forbids instructors from booking as a student (403)', async () => {
      const token = await tokenFor('teacher@example.com');
      await http()
        .post(`/api/lessons/${lessonId}/bookings`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  describe('booking endpoints', () => {
    it('books, lists and cancels', async () => {
      const token = await tokenFor('student@example.com');
      const auth = { Authorization: `Bearer ${token}` };

      const booked = await http()
        .post(`/api/lessons/${lessonId}/bookings`)
        .set(auth)
        .expect(201);
      const bookingId = (booked.body as { id: string }).id;

      const list = await http().get('/api/bookings').set(auth).expect(200);
      expect(list.body).toHaveLength(1);

      const cancelled = await http()
        .post(`/api/bookings/${bookingId}/cancellation`)
        .set(auth)
        .expect(200);
      expect(cancelled.body).toMatchObject({ status: 'cancelled' });
    });

    it('maps business rules to 409 with an error code', async () => {
      await http()
        .post(`/api/lessons/${lessonId}/bookings`)
        .set('Authorization', `Bearer ${await tokenFor('student@example.com')}`)
        .expect(201);

      const res = await http()
        .post(`/api/lessons/${lessonId}/bookings`)
        .set(
          'Authorization',
          `Bearer ${await tokenFor('student2@example.com')}`,
        )
        .expect(409);
      expect(res.body).toMatchObject({ error: 'LESSON_FULL' });
    });

    it("hides other students' bookings (404, not 403)", async () => {
      const booked = await http()
        .post(`/api/lessons/${lessonId}/bookings`)
        .set('Authorization', `Bearer ${await tokenFor('student@example.com')}`)
        .expect(201);

      await http()
        .post(
          `/api/bookings/${(booked.body as { id: string }).id}/cancellation`,
        )
        .set(
          'Authorization',
          `Bearer ${await tokenFor('student2@example.com')}`,
        )
        .expect(404);
    });

    it('validates ids (400) and unknown lessons (404)', async () => {
      const auth = {
        Authorization: `Bearer ${await tokenFor('student@example.com')}`,
      };
      await http()
        .post('/api/lessons/not-a-uuid/bookings')
        .set(auth)
        .expect(400);
      await http()
        .post('/api/lessons/00000000-0000-4000-8000-000000000000/bookings')
        .set(auth)
        .expect(404);
    });
  });
});
