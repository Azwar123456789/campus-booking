/**
 * SQL that creates and maintains the database logins (ADR-028, principle of least privilege).
 *
 * Pure functions without imports, so the exact SQL can be printed, reviewed and tested on its own.
 * Every statement is idempotent: `npm run db:roles` can run on a fresh database, on an existing
 * one whose tables are owned by the admin, and again after every migration.
 */

export interface RoleConfig {
  migrator: { name: string; password: string };
  app: { name: string; password: string };
  readonly: { name: string; password: string };
}

/** Only plain lower-case identifiers are accepted, so names can be put in SQL safely. */
export function identifier(name: string): string {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(name)) {
    throw new Error(`Invalid role or database name: "${name}"`);
  }
  return `"${name}"`;
}

/** A SQL string literal. Passwords cannot be bound as parameters in CREATE/ALTER ROLE. */
export function literal(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

const COMMON =
  'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS';

/**
 * Cluster-wide: the roles themselves and their session defaults. Roles exist once per server.
 * `exists` tells which roles are already there (CREATE ROLE has no IF NOT EXISTS).
 */
export function roleStatements(
  config: RoleConfig,
  exists: (name: string) => boolean,
): string[] {
  const { migrator, app, readonly } = config;
  const upsert = (name: string, password: string, limit: number) =>
    `${exists(name) ? 'ALTER' : 'CREATE'} ROLE ${identifier(name)} WITH ${COMMON} ` +
    `CONNECTION LIMIT ${limit} PASSWORD ${literal(password)}`;
  const m = identifier(migrator.name);
  const a = identifier(app.name);
  const r = identifier(readonly.name);
  return [
    // Limits leave room above each pool (POOL_SIZE in database.options.ts) for one extra process.
    upsert(migrator.name, migrator.password, 10),
    upsert(app.name, app.password, 30),
    upsert(readonly.name, readonly.password, 10),
    // The API should never wait forever on a lock or run away with a query (TX: deadlocks, bottlenecks).
    `ALTER ROLE ${a} SET lock_timeout = '3s'`,
    `ALTER ROLE ${a} SET statement_timeout = '5s'`,
    `ALTER ROLE ${a} SET idle_in_transaction_session_timeout = '60s'`,
    // Read-only at the session level as well as by privileges (defence in depth).
    `ALTER ROLE ${r} SET default_transaction_read_only = on`,
    `ALTER ROLE ${r} SET statement_timeout = '30s'`,
    `ALTER ROLE ${m} SET lock_timeout = '10s'`,
  ];
}

/** Per database: who may connect, who owns the schema and what each login may do. */
export function databaseStatements(
  config: RoleConfig,
  database: string,
): string[] {
  const db = identifier(database);
  const m = identifier(config.migrator.name);
  const a = identifier(config.app.name);
  const r = identifier(config.readonly.name);
  const migratorName = config.migrator.name;
  return [
    // Nobody connects just because they have a login.
    `REVOKE ALL ON DATABASE ${db} FROM PUBLIC`,
    `GRANT CONNECT ON DATABASE ${db} TO ${a}, ${r}`,
    // CREATE lets the migrator install trusted extensions such as btree_gist.
    `GRANT CONNECT, CREATE ON DATABASE ${db} TO ${m}`,
    `REVOKE CREATE ON SCHEMA public FROM PUBLIC`,
    `GRANT USAGE, CREATE ON SCHEMA public TO ${m}`,
    `GRANT USAGE ON SCHEMA public TO ${a}, ${r}`,
    // Objects created earlier by the admin are handed to the migrator. Objects that belong to an
    // extension, and sequences owned by a table column, follow their parent and are skipped.
    `DO $$
DECLARE obj record;
BEGIN
  FOR obj IN
    SELECT c.relname, c.relkind
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'S')
       AND pg_get_userbyid(c.relowner) <> ${literal(migratorName)}
       AND NOT EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
                          AND d.deptype IN ('e', 'a', 'i'))
  LOOP
    EXECUTE format('ALTER %s public.%I OWNER TO %I',
      CASE obj.relkind WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW'
                       WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END,
      obj.relname, ${literal(migratorName)});
  END LOOP;
  FOR obj IN
    SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE n.nspname = 'public' AND t.typtype = 'e'
       AND pg_get_userbyid(t.typowner) <> ${literal(migratorName)}
       AND NOT EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_type'::regclass AND d.objid = t.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('ALTER TYPE public.%I OWNER TO %I', obj.typname, ${literal(migratorName)});
  END LOOP;
END $$`,
    // The app may read and write rows, but never DELETE, TRUNCATE or change the schema.
    `GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO ${a}`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${a}`,
    `GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${r}`,
    // The app has no business with TypeORM's migration log.
    `DO $$ BEGIN
  IF to_regclass('public.migrations') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON TABLE public.migrations FROM ${a}';
  END IF;
END $$`,
    // Tables and views created by future migrations get the same rights automatically.
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${m} IN SCHEMA public GRANT SELECT, INSERT, UPDATE ON TABLES TO ${a}`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${m} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${a}`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${m} IN SCHEMA public GRANT SELECT ON TABLES TO ${r}`,
  ];
}
