import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { AiStudentSummary } from '../ai/entities/ai-student-summary.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { EnvironmentVariables } from '../config/env.validation';
import { EvaluationArea } from '../evaluations/entities/evaluation-area.entity';
import { LessonEvaluationScore } from '../evaluations/entities/lesson-evaluation-score.entity';
import { LessonEvaluation } from '../evaluations/entities/lesson-evaluation.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { StudentProfile } from '../users/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';

export const ENTITIES = [
  User,
  StudentProfile,
  Lesson,
  Booking,
  AiStudentSummary,
  EvaluationArea,
  LessonEvaluation,
  LessonEvaluationScore,
];

type DatabaseEnv = Pick<
  EnvironmentVariables,
  | 'NODE_ENV'
  | 'DATABASE_HOST'
  | 'DATABASE_PORT'
  | 'DATABASE_USER'
  | 'DATABASE_PASSWORD'
  | 'DATABASE_NAME'
> &
  Partial<
    Pick<
      EnvironmentVariables,
      | 'DATABASE_MIGRATOR_USER'
      | 'DATABASE_MIGRATOR_PASSWORD'
      | 'DATABASE_ADMIN_USER'
      | 'DATABASE_ADMIN_PASSWORD'
      | 'DATABASE_READONLY_USER'
      | 'DATABASE_READONLY_PASSWORD'
    >
  >;

/**
 * Which database login to connect as (ADR-028, principle of least privilege):
 * - `app`: the running API. SELECT/INSERT/UPDATE only.
 * - `migrator`: owns the schema. Migrations, seed and test setup.
 * - `readonly`: SELECT only. The NoSQL migrator reads Postgres with this login.
 * - `admin`: superuser. Only `db:roles` uses it.
 */
export type DatabaseLogin = 'app' | 'migrator' | 'readonly' | 'admin';

/**
 * Pool size per login, kept below each role's CONNECTION LIMIT (role-statements.ts). The pool then
 * makes extra queries wait for a free connection instead of the server refusing new ones.
 */
export const POOL_SIZE: Record<DatabaseLogin, number> = {
  app: 10,
  migrator: 4,
  readonly: 4,
  admin: 2,
};

export function credentialsFor(
  env: DatabaseEnv,
  login: DatabaseLogin,
): { username: string; password: string } {
  const pairs: Record<DatabaseLogin, [string | undefined, string | undefined]> =
    {
      app: [env.DATABASE_USER, env.DATABASE_PASSWORD],
      migrator: [env.DATABASE_MIGRATOR_USER, env.DATABASE_MIGRATOR_PASSWORD],
      readonly: [env.DATABASE_READONLY_USER, env.DATABASE_READONLY_PASSWORD],
      admin: [env.DATABASE_ADMIN_USER, env.DATABASE_ADMIN_PASSWORD],
    };
  const [username, password] = pairs[login];
  if (!username || !password) {
    const prefix =
      login === 'app' ? 'DATABASE' : `DATABASE_${login.toUpperCase()}`;
    throw new Error(
      `${prefix}_USER and ${prefix}_PASSWORD must be set to connect as "${login}".`,
    );
  }
  return { username, password };
}

/**
 * The single definition of how we connect to PostgreSQL. Used by the Nest app (AppModule),
 * the TypeORM CLI (data-source.ts), the seed script, the migrator and the tests.
 */
export function buildDataSourceOptions(
  env: DatabaseEnv,
  login: DatabaseLogin = 'app',
): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    ...credentialsFor(env, login),
    database: env.DATABASE_NAME,
    extra: { max: POOL_SIZE[login] },
    entities: ENTITIES,
    // .ts when run with ts-node (CLI, tests), .js when run from dist/ in production.
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // Postgres' built-in gen_random_uuid() instead of the uuid-ossp extension (ADR-021).
    uuidExtension: 'pgcrypto',
    // Never run CREATE EXTENSION on connect: only migrations change the database, and the app login
    // is not allowed to (ADR-028). gen_random_uuid() is built into Postgres 13+.
    installExtensions: false,
    // The schema only changes through migrations, never automatically (ADR-004, ADR-022).
    synchronize: false,
    migrationsRun: false,
    logging:
      env.NODE_ENV === 'development'
        ? ['error', 'warn', 'migration']
        : ['error'],
  };
}
