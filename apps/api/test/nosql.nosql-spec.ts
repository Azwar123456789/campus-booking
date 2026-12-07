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
import { migrateNosql } from '../src/migrator/migrate-nosql';

/**
 * MongoDB and Neo4j end to end (ADR-032, ADR-033): Postgres test data → migrator → the same
 * booking rules and races as test/bookings.e2e-spec.ts, now against the two other databases.
 * Needs `npm run nosql:up`. Uses the dev MongoDB database and the single Neo4j database:
 * afterwards `npm run nosql:migrate` copies the demo data back (scripts/verify-db-exam.sh does it).
 */
describe('MongoDB and Neo4j (nosql e2e)', () => {
  let app: INestApplication<App>;
  let owner: DataSource;
  let readonly: DataSource;
  const env = validateEnv(process.env);
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  // Hours from 09:00 UTC today (10:00 or 11:00 in Denmark), so the driving lessons always start
  // inside the students' own booking hours, 08:00–17:00 (ADR-035), whatever time the tests run.
  const base = new Date().setUTCHours(9, 0, 0, 0);
  const hours = (h: number) => new Date(base + h * 3600_000).toISOString();

  const migrate = () =>
    migrateNosql({
      target: 'all',
      postgres: readonly,
      mongoUri: env.MONGODB_MIGRATOR_URI,
      neo4j: {
        uri: env.NEO4J_URI ?? '',
        user: env.NEO4J_USER ?? 'neo4j',
        password: env.NEO4J_PASSWORD ?? '',
      },
      log: () => undefined,
    });

  beforeAll(async () => {
    // These tests replace the contents of MongoDB and Neo4j: refuse anything but a local server.
    const local =
      /@(localhost|127\.0\.0\.1)[:/]|\/\/(localhost|127\.0\.0\.1)[:/]/;
    if (
      !local.test(env.MONGODB_MIGRATOR_URI ?? '') ||
      !local.test(env.NEO4J_URI ?? '')
    ) {
      throw new Error(
        'NoSQL tests only run against localhost MongoDB and Neo4j.',
      );
    }
    owner = new DataSource(buildDataSourceOptions(env, 'migrator'));
    readonly = new DataSource(buildDataSourceOptions(env, 'readonly'));
    await Promise.all([owner.initialize(), readonly.initialize()]);
    await owner.query(
      'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
    );
    const hash = await bcrypt.hash('Correct-horse-1', 4);
    const people: [string, string][] = [
      ['t1', 'instructor'],
      ['t2', 'instructor'],
      ...Array.from(
        { length: 8 },
        (_, i) => [`s${i}`, 'student'] as [string, string],
      ),
    ];
    for (const [key, role] of people) {
      const rows: { id: string }[] = await owner.query(
        `INSERT INTO users (email, password_hash, role, first_name, last_name)
         VALUES ($1, $2, $3, $4, 'Test') RETURNING id`,
        [`${key}@example.com`, hash, role, key],
      );
      ids[key] = rows[0].id;
      if (role === 'student') {
        await owner.query(
          'INSERT INTO student_profiles (user_id, driving_lessons_goal) VALUES ($1, 20)',
          [ids[key]],
        );
      }
    }
    const lesson = async (
      key: string,
      teacher: string,
      type: string,
      start: number,
      capacity: number,
      status = 'scheduled',
    ) => {
      const rows: { id: string }[] = await owner.query(
        `INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity, status, transmission)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          type,
          ids[teacher],
          hours(start),
          hours(start + 1),
          capacity,
          status,
          type === 'driving' ? 'manual' : null,
        ],
      );
      ids[key] = rows[0].id;
    };
    await lesson('theory', 't1', 'theory', 48, 3);
    await lesson('drivingA', 't1', 'driving', 72, 1);
    await lesson('drivingB', 't2', 'driving', 72.5, 1); // overlaps drivingA, other instructor
    await lesson('past', 't2', 'driving', -48, 1, 'completed');
    await owner.query(
      `INSERT INTO bookings (lesson_id, student_id, status, instructor_note) VALUES ($1, $2, 'completed', 'God')`,
      [ids.past, ids.s0],
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    for (const [key] of people) {
      const res = await http()
        .post('/api/auth/login')
        .send({ email: `${key}@example.com`, password: 'Correct-horse-1' });
      tokens[key] = (res.body as { accessToken: string }).accessToken;
    }
  });

  afterAll(async () => {
    await Promise.all([app.close(), owner.destroy(), readonly.destroy()]);
  });

  it('migrates Postgres to MongoDB and Neo4j, and every validation check passes', async () => {
    const checks = await migrate();
    expect(checks.filter((c) => !c.ok)).toEqual([]);
    expect(checks.find((c) => c.check === 'lessons')).toMatchObject({
      postgres: 4,
      mongodb: 4,
      neo4j: 4,
    });
  });

  it('is idempotent: a second run gives the same result', async () => {
    const checks = await migrate();
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(checks.find((c) => c.check === 'users')).toMatchObject({
      mongodb: 10,
      neo4j: 10,
    });
  });

  it('gives the same progress from all three databases', async () => {
    const results = await Promise.all(
      ['', '/mongo', '/neo4j'].map((prefix) =>
        http()
          .get(`/api${prefix}/students/${ids.s0}/progress`)
          .set(auth('s0'))
          .expect(200),
      ),
    );
    const [pg, mongo, graph] = results.map((r) => r.body as object);
    expect(mongo).toEqual(pg);
    expect(graph).toEqual(pg);
  });

  describe.each(['mongo', 'neo4j'])('%s', (db) => {
    beforeAll(() => migrate());

    it('never overbooks: 8 students race for 3 seats', async () => {
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          http()
            .post(`/api/${db}/lessons/${ids.theory}/bookings`)
            .set(auth(`s${i}`)),
        ),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(results.filter((r) => r.status === 409)).toHaveLength(5);
      const list = await http()
        .get(`/api/${db}/lessons`)
        .set(auth('s0'))
        .expect(200);
      const theory = (
        list.body as { items: { id: string; seatsLeft: number }[] }
      ).items.find((l) => l.id === ids.theory);
      expect(theory?.seatsLeft).toBe(0);
    });

    it('stops one student from booking two overlapping lessons at the same time', async () => {
      const results = await Promise.all(
        ['drivingA', 'drivingB'].map((key) =>
          http()
            .post(`/api/${db}/lessons/${ids[key]}/bookings`)
            .set(auth('s7')),
        ),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(results.find((r) => r.status === 409)?.body).toMatchObject({
        error: 'STUDENT_OVERLAP',
      });
    });

    it('cancels in time and frees the seat', async () => {
      const mine = await http()
        .get(`/api/${db}/bookings`)
        .set(auth('s7'))
        .expect(200);
      const booking = (mine.body as { id: string; status: string }[]).find(
        (b) => b.status === 'booked',
      );
      expect(booking).toBeDefined();
      const res = await http()
        .post(`/api/${db}/bookings/${booking?.id}/cancellation`)
        .set(auth('s7'))
        .expect(200);
      expect(res.body).toMatchObject({ status: 'cancelled' });
    });
  });
});
