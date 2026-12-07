import { DataSource } from 'typeorm';
import { validateEnv } from '../src/config/env.validation';
import {
  buildDataSourceOptions,
  DatabaseLogin,
} from '../src/database/database.options';

/**
 * Proves the principle of least privilege (ADR-028, Database Security: "Backend apps should get
 * only the permissions they need"). 42501 = insufficient_privilege, 25006 = read_only_sql_transaction.
 */
describe('Database logins and privileges (e2e)', () => {
  const sources: Partial<Record<DatabaseLogin, DataSource>> = {};
  const as = (login: DatabaseLogin): DataSource => sources[login]!; // set in beforeAll

  beforeAll(async () => {
    const env = validateEnv(process.env);
    for (const login of ['app', 'readonly', 'migrator'] as const) {
      sources[login] = new DataSource(buildDataSourceOptions(env, login));
      await sources[login].initialize();
    }
  });

  afterAll(async () => {
    await Promise.all(Object.values(sources).map((ds) => ds.destroy()));
  });

  describe('app (the running API)', () => {
    it('can read and write rows', async () => {
      await expect(
        as('app').query('SELECT count(*) FROM bookings'),
      ).resolves.toBeDefined();
      await expect(
        as('app').query(`UPDATE users SET updated_at = updated_at WHERE false`),
      ).resolves.toBeDefined();
    });

    it.each([
      ['DELETE', 'DELETE FROM bookings'],
      ['TRUNCATE', 'TRUNCATE bookings'],
      ['DROP TABLE', 'DROP TABLE bookings'],
      ['ALTER TABLE', 'ALTER TABLE users ADD COLUMN hacked int'],
      ['CREATE TABLE', 'CREATE TABLE hacked (id int)'],
      ['read the migration log', 'SELECT * FROM migrations'],
    ])('may not %s', async (_name, sql) => {
      await expect(as('app').query(sql)).rejects.toMatchObject({
        code: '42501',
      });
    });

    it('may not run programs on the server', async () => {
      await expect(
        as('app').query(`COPY users TO PROGRAM 'id'`),
      ).rejects.toMatchObject({ code: '42501' });
    });

    it('has a lock timeout, so it never waits forever on a lock', async () => {
      const rows: { lock_timeout: string }[] =
        await as('app').query('SHOW lock_timeout');
      expect(rows[0].lock_timeout).toBe('3s');
    });
  });

  describe('readonly (DataGrip, reports, NoSQL migrator)', () => {
    it('can read', async () => {
      await expect(
        as('readonly').query('SELECT count(*) FROM lessons'),
      ).resolves.toBeDefined();
    });

    it('cannot write', async () => {
      await expect(
        as('readonly').query(`UPDATE users SET updated_at = now() WHERE false`),
      ).rejects.toMatchObject({ code: '25006' });
    });
  });

  describe('migrator (schema owner)', () => {
    it('owns every table in the schema', async () => {
      const rows: { owner: string }[] = await as('migrator').query(
        `SELECT DISTINCT pg_get_userbyid(c.relowner) AS owner
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind = 'r'`,
      );
      expect(rows).toEqual([{ owner: process.env.DATABASE_MIGRATOR_USER }]);
    });

    it('is not a superuser', async () => {
      const rows: { rolsuper: boolean }[] = await as('migrator').query(
        `SELECT rolsuper FROM pg_roles WHERE rolname = current_user`,
      );
      expect(rows[0].rolsuper).toBe(false);
    });
  });
});
