import { MongoClient } from 'mongodb';
import neo4j from 'neo4j-driver';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.validation';
import { loadEnvFiles } from '../config/load-env';
import { buildDataSourceOptions } from '../database/database.options';
import { extractFromPostgres } from './extract';
import { loadMongo } from './load-mongo';
import { loadNeo4j } from './load-neo4j';
import { toGraph, toMongoDocuments } from './transform';
import { type Check, validate } from './validate';

export type Target = 'mongo' | 'neo4j' | 'all';

export interface MigrationOptions {
  target: Target;
  postgres: DataSource;
  mongoUri?: string;
  neo4j?: { uri: string; user: string; password: string };
  log?: (message: string) => void;
}

/**
 * The migrator application (ADR-033), following "Migration Flow" (Introduction s. 27):
 * 1 connect to Postgres → 2 extract → 3 connect to the targets → 4 transform → 5 load → 6 validate.
 * Postgres is the source of truth; MongoDB and Neo4j are rebuilt as exact copies, idempotently.
 * There is no transaction across three databases: correctness comes from idempotent upserts and
 * from the validation step (Transactions s. 42–44: no distributed transaction; compensate instead).
 */
export async function migrateNosql(
  options: MigrationOptions,
): Promise<Check[]> {
  const log = options.log ?? ((m: string) => console.log(m));
  const started = Date.now();
  const src = await extractFromPostgres(options.postgres);
  log(
    `Extracted ${src.users.length} users, ${src.lessons.length} lessons, ` +
      `${src.bookings.length} bookings, ${src.summaries.length} AI summaries from Postgres`,
  );

  const useMongo = options.target !== 'neo4j';
  const useNeo4j = options.target !== 'mongo';
  const mongo =
    useMongo && options.mongoUri ? new MongoClient(options.mongoUri) : null;
  const driver =
    useNeo4j && options.neo4j
      ? neo4j.driver(
          options.neo4j.uri,
          neo4j.auth.basic(options.neo4j.user, options.neo4j.password),
          {
            disableLosslessIntegers: true,
          },
        )
      : null;
  if (useMongo && !mongo) throw new Error('MONGODB_MIGRATOR_URI is not set');
  if (useNeo4j && !driver)
    throw new Error('NEO4J_URI / NEO4J_PASSWORD are not set');

  try {
    if (mongo) await loadMongo(mongo.db(), toMongoDocuments(src), log);
    if (driver) await loadNeo4j(driver, toGraph(src), log);
    const checks = await validate(src, mongo?.db() ?? null, driver);
    log(
      `Migration finished in ${((Date.now() - started) / 1000).toFixed(1)} s`,
    );
    return checks;
  } finally {
    await mongo?.close();
    await driver?.close();
  }
}

async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateEnv(process.env);
  const arg =
    process.argv.find((a) => a.startsWith('--target='))?.split('=')[1] ?? 'all';
  if (!['mongo', 'neo4j', 'all'].includes(arg))
    throw new Error('--target must be mongo, neo4j or all');
  // Read-only login: the migrator can never change the source (ADR-028).
  const postgres = new DataSource(buildDataSourceOptions(env, 'readonly'));
  await postgres.initialize();
  try {
    const checks = await migrateNosql({
      target: arg as Target,
      postgres,
      mongoUri: env.MONGODB_MIGRATOR_URI,
      neo4j: env.NEO4J_URI
        ? {
            uri: env.NEO4J_URI,
            user: env.NEO4J_USER ?? 'neo4j',
            password: env.NEO4J_PASSWORD ?? '',
          }
        : undefined,
    });
    console.table(checks);
    if (checks.some((c) => !c.ok)) {
      console.error('Validation FAILED: the targets do not match Postgres.');
      process.exit(2);
    }
    console.log('Validation OK: MongoDB and Neo4j match Postgres.');
  } finally {
    await postgres.destroy();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
