import { DataSource } from 'typeorm';
import { validateEnv } from '../src/config/env.validation';
import { buildDataSourceOptions } from '../src/database/database.options';
import { useTestDatabase } from './test-env';

/**
 * Runs once before all e2e tests: rebuilds the TEST database from the migrations,
 * so the tests always check the real schema that production gets.
 */
export default async function globalSetup(): Promise<void> {
  useTestDatabase();
  const dataSource = new DataSource(
    buildDataSourceOptions(validateEnv(process.env), 'migrator'),
  );
  await dataSource.initialize();
  try {
    await dataSource.dropDatabase(); // only the _test database, guarded in useTestDatabase()
    await dataSource.runMigrations();
    // Default privileges gave the app login rights on the new migration log too; take them back,
    // as `npm run db:roles` does after migrations in development and production (ADR-028).
    const appUser = process.env.DATABASE_USER;
    if (appUser && /^[a-z_][a-z0-9_]*$/.test(appUser)) {
      await dataSource.query(
        `REVOKE ALL ON TABLE migrations FROM "${appUser}"`,
      );
    }
  } finally {
    await dataSource.destroy();
  }
}
