import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager, ObjectLiteral } from 'typeorm';
import { AiStudentSummary } from '../ai/entities/ai-student-summary.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { validateEnv } from '../config/env.validation';
import { loadEnvFiles } from '../config/load-env';
import { LessonEvaluationScore } from '../evaluations/entities/lesson-evaluation-score.entity';
import { LessonEvaluation } from '../evaluations/entities/lesson-evaluation.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { StudentProfile } from '../users/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';
import { buildDataSourceOptions } from './database.options';
import { generateSeedData } from './seed-data';

/**
 * `npm run db:seed`: synthetic demo data (ADR-031), at least 100 rows per entity. Never real people.
 *
 * Runs as the schema owner (`migrator`). Refuses to run if users exist, unless SEED_RESET=true,
 * which empties the tables first (fictive data only). Everything happens in one transaction:
 * either the whole data set is created or nothing is.
 */

const BCRYPT_COST = 12;
const CHUNK = 500;

async function insertChunked<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: new () => T,
  rows: object[],
): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await manager
      .createQueryBuilder()
      .insert()
      .into(entity)
      .values(rows.slice(i, i + CHUNK))
      .execute();
  }
}

async function seed(manager: EntityManager, password: string): Promise<string> {
  const data = generateSeedData(new Date());
  // One hash for all demo users keeps seeding fast. Real users each get their own salt.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  await insertChunked(
    manager,
    User,
    data.users.map((u) => ({ ...u, passwordHash })),
  );
  await insertChunked(manager, StudentProfile, data.profiles);
  await insertChunked(manager, Lesson, data.lessons);
  await insertChunked(manager, Booking, data.bookings);
  await insertChunked(manager, AiStudentSummary, data.summaries);

  // Evaluation areas are reference data from the migration; scores refer to them by code.
  const areas: { id: string; code: string }[] = await manager.query(
    `SELECT id, code FROM evaluation_areas`,
  );
  const areaId = new Map(areas.map((a) => [a.code, a.id]));
  await insertChunked(
    manager,
    LessonEvaluation,
    data.evaluations.map((e) => ({
      bookingId: e.bookingId,
      evaluatedBy: e.evaluatedBy,
      comment: e.comment,
      createdAt: e.createdAt,
      updatedAt: e.createdAt,
    })),
  );
  const scores = data.evaluations.flatMap((e) =>
    e.scores.map((s) => {
      const id = areaId.get(s.areaCode);
      if (!id)
        throw new Error(
          `Evaluation area ${s.areaCode} is missing; run the migrations first`,
        );
      return { bookingId: e.bookingId, areaId: id, score: s.score };
    }),
  );
  await insertChunked(manager, LessonEvaluationScore, scores);

  const count = (role: string) =>
    data.users.filter((u) => u.role === role).length;
  return (
    `Seeded ${count('admin')} admins, ${count('instructor')} instructors, ${count('student')} students, ` +
    `${data.profiles.length} student profiles, ${data.lessons.length} lessons, ${data.bookings.length} bookings ` +
    `${data.summaries.length} synthetic AI summaries, ${data.evaluations.length} lesson evaluations ` +
    `and ${scores.length} smiley scores.`
  );
}

async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateEnv(process.env);
  if (!env.SEED_DEMO_PASSWORD) {
    throw new Error('SEED_DEMO_PASSWORD must be set to seed demo users.');
  }
  const password = env.SEED_DEMO_PASSWORD;
  const reset = process.env.SEED_RESET === 'true';
  // SEED_RESET empties the tables. Only ever on a local development or test database (never production).
  const localHosts = ['localhost', '127.0.0.1', '::1'];
  if (
    reset &&
    (env.NODE_ENV === 'production' || !localHosts.includes(env.DATABASE_HOST))
  ) {
    throw new Error(
      `SEED_RESET refused: only allowed on a local database (host ${env.DATABASE_HOST}, NODE_ENV ${env.NODE_ENV}).`,
    );
  }
  const dataSource = new DataSource(buildDataSourceOptions(env, 'migrator'));
  await dataSource.initialize();
  try {
    if (!reset && (await dataSource.getRepository(User).count()) > 0) {
      console.log(
        'Database already contains users – seed skipped (nothing was changed). ' +
          'Use SEED_RESET=true to replace the demo data.',
      );
      return;
    }
    const summary = await dataSource.transaction(async (manager) => {
      if (reset) {
        await manager.query(
          'TRUNCATE lesson_evaluation_scores, lesson_evaluations, ai_student_summaries, bookings, lessons, student_profiles, users',
        );
      }
      return seed(manager, password);
    });
    console.log(summary);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
