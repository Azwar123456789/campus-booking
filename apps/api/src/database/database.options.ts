import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { Booking } from '../bookings/entities/booking.entity';
import { EnvironmentVariables } from '../config/env.validation';
import { Lesson } from '../lessons/entities/lesson.entity';
import { StudentProfile } from '../users/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';

export const ENTITIES = [User, StudentProfile, Lesson, Booking];

type DatabaseEnv = Pick<
  EnvironmentVariables,
  | 'NODE_ENV'
  | 'DATABASE_HOST'
  | 'DATABASE_PORT'
  | 'DATABASE_USER'
  | 'DATABASE_PASSWORD'
  | 'DATABASE_NAME'
>;

/**
 * The single definition of how we connect to PostgreSQL. Used by the Nest app (AppModule),
 * the TypeORM CLI (data-source.ts), the seed script and the tests.
 */
export function buildDataSourceOptions(env: DatabaseEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    entities: ENTITIES,
    // .ts when run with ts-node (CLI, tests), .js when run from dist/ in production.
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // Postgres' built-in gen_random_uuid() instead of the uuid-ossp extension (ADR-021).
    uuidExtension: 'pgcrypto',
    // The schema only changes through migrations, never automatically (ADR-004, ADR-022).
    synchronize: false,
    migrationsRun: false,
    logging:
      env.NODE_ENV === 'development'
        ? ['error', 'warn', 'migration']
        : ['error'],
  };
}
