import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.validation';
import { loadEnvFiles } from '../config/load-env';
import { credentialsFor } from './database.options';
import {
  databaseStatements,
  RoleConfig,
  roleStatements,
} from './role-statements';

/**
 * `npm run db:roles`: creates or updates the migrator, app and read-only logins and their
 * privileges in the main and the test database (ADR-028). Connects as the admin (superuser).
 * Safe to run again at any time, also after migrations.
 */
async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateEnv(process.env);
  const admin = credentialsFor(env, 'admin');
  const toRole = (login: 'migrator' | 'app' | 'readonly') => {
    const { username, password } = credentialsFor(env, login);
    return { name: username, password };
  };
  const config: RoleConfig = {
    migrator: toRole('migrator'),
    app: toRole('app'),
    readonly: toRole('readonly'),
  };
  const databases = [
    ...new Set(
      [env.DATABASE_NAME, process.env.DATABASE_TEST_NAME].filter(
        (name): name is string => Boolean(name),
      ),
    ),
  ];

  for (const [index, database] of databases.entries()) {
    const ds = new DataSource({
      type: 'postgres',
      host: env.DATABASE_HOST,
      port: env.DATABASE_PORT,
      username: admin.username,
      password: admin.password,
      database,
    });
    try {
      await ds.initialize();
    } catch (error) {
      if (index > 0) {
        console.log(`Skipping ${database}: ${(error as Error).message}`);
        continue;
      }
      throw error;
    }
    try {
      if (index === 0) {
        const rows: { rolname: string }[] = await ds.query(
          'SELECT rolname FROM pg_roles',
        );
        const existing = new Set(rows.map((row) => row.rolname));
        for (const sql of roleStatements(config, (n) => existing.has(n))) {
          await ds.query(sql);
        }
      }
      for (const sql of databaseStatements(config, database)) {
        await ds.query(sql);
      }
      console.log(
        `Roles and privileges applied to ${database}: ` +
          `${config.migrator.name} (owner), ${config.app.name} (app), ${config.readonly.name} (read-only).`,
      );
    } finally {
      await ds.destroy();
    }
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
