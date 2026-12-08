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

/** AI summaries end to end with the deterministic fake provider (ADR-030). */
describe('AI summaries (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });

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
    const hash = await bcrypt.hash('Correct-horse-1', 4);
    for (const [key, role] of [
      ['teacher', 'instructor'],
      ['anna', 'student'],
      ['bo', 'student'],
    ]) {
      const rows: { id: string }[] = await db.query(
        `INSERT INTO users (email, password_hash, role, first_name, last_name)
         VALUES ($1, $2, $3, $4, 'Test') RETURNING id`,
        [`${key}@example.com`, hash, role, key],
      );
      ids[key] = rows[0].id;
      if (role === 'student') {
        await db.query(
          `INSERT INTO student_profiles (user_id, driving_lessons_goal) VALUES ($1, 20)`,
          [ids[key]],
        );
      }
      const res = await http()
        .post('/api/auth/login')
        .send({ email: `${key}@example.com`, password: 'Correct-horse-1' });
      tokens[key] = (res.body as { accessToken: string }).accessToken;
    }
    const lesson: { id: string }[] = await db.query(
      `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
       VALUES ('driving', $1, now() - interval '2 days', now() - interval '2 days' + interval '45 minutes', 1, 'completed', 'manual')
       RETURNING id`,
      [ids.teacher],
    );
    await db.query(
      `INSERT INTO bookings (lesson_id, student_id, status, instructor_note)
       VALUES ($1, $2, 'completed', 'Rundkørsel sikkert')`,
      [lesson[0].id, ids.anna],
    );
  });

  it('generates, stores and lists a summary', async () => {
    const created = await http()
      .post(`/api/students/${ids.anna}/ai-summaries`)
      .set(auth('teacher'))
      .expect(201);
    expect(created.body).toMatchObject({
      studentId: ids.anna,
      provider: 'fake',
      model: 'fake-1',
      sourceLessonCount: 1,
    });

    const stored: { requested_by: string }[] = await db.query(
      'SELECT requested_by FROM ai_student_summaries WHERE student_id = $1',
      [ids.anna],
    );
    expect(stored).toEqual([{ requested_by: ids.teacher }]);

    const list = await http()
      .get(`/api/students/${ids.anna}/ai-summaries`)
      .set(auth('anna'))
      .expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('answers 409 when there is nothing to summarise', async () => {
    const res = await http()
      .post(`/api/students/${ids.bo}/ai-summaries`)
      .set(auth('teacher'))
      .expect(409);
    expect(res.body).toMatchObject({ error: 'NOTHING_TO_SUMMARIZE' });
  });

  it('lets only instructors and admins generate, and students read only their own', async () => {
    await http()
      .post(`/api/students/${ids.anna}/ai-summaries`)
      .set(auth('anna'))
      .expect(403);
    await http()
      .get(`/api/students/${ids.anna}/ai-summaries`)
      .set(auth('bo'))
      .expect(404);
  });
});
