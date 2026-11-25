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
    buildDataSourceOptions(validateEnv(process.env)),
  );
  await dataSource.initialize();
  try {
    await dataSource.dropDatabase(); // only the _test database, guarded in useTestDatabase()
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
