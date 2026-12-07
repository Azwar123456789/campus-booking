import { loadEnvFiles } from '../src/config/load-env';

/**
 * Points every e2e test at the separate test database (ADR-019), never the development database.
 */
export function useTestDatabase(): void {
  loadEnvFiles();
  process.env.NODE_ENV = 'test';
  // Tests never call a real model: deterministic, free and offline (ADR-030).
  process.env.AI_PROVIDER = 'fake';
  process.env.DATABASE_NAME =
    process.env.DATABASE_TEST_NAME ?? 'campus_booking_test';
  if (!process.env.DATABASE_NAME.endsWith('_test')) {
    throw new Error(
      `Refusing to run e2e tests against "${process.env.DATABASE_NAME}": the name must end with _test.`,
    );
  }
}
