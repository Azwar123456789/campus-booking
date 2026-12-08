import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.validation';
import { loadEnvFiles } from '../config/load-env';
import { buildDataSourceOptions } from './database.options';

/**
 * Changes the password of the fictive demo users (…@example.com) WITHOUT touching any other data.
 *
 * Used when the demo password has been exposed. Reads the new password from SEED_DEMO_PASSWORD and,
 * if given, the old one from DEMO_PASSWORD_OLD, so it can prove that the old one no longer works.
 * Never prints a password. Runs as the migrator login (the table owner), never as the app login.
 *
 *   local:  npm run db:rotate-demo-password -w @campus-booking/api
 *   server: docker compose run --rm --no-deps -e … api node apps/api/dist/database/rotate-demo-password.js
 */
const BCRYPT_COST = 12; // same cost as the seed and the login
const DEMO_USERS = '%@example.com'; // the seed only creates fictive users on this reserved domain

async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateEnv(process.env);
  const next = env.SEED_DEMO_PASSWORD;
  const old = process.env.DEMO_PASSWORD_OLD;
  if (!next || next.length < 12) {
    throw new Error(
      'SEED_DEMO_PASSWORD must be set to the NEW password (at least 12 characters).',
    );
  }
  if (old && old === next) {
    throw new Error('The new password is the same as the old one.');
  }
  const hash = await bcrypt.hash(next, BCRYPT_COST);
  const dataSource = new DataSource(buildDataSourceOptions(env, 'migrator'));
  await dataSource.initialize();
  try {
    // One statement in one transaction: either every demo user gets the new password or none does.
    const [, changed]: [unknown, number] = await dataSource.query(
      `UPDATE users SET password_hash = $1, updated_at = now() WHERE email LIKE $2`,
      [hash, DEMO_USERS],
    );
    const [sample]: { password_hash: string }[] = await dataSource.query(
      `SELECT password_hash FROM users WHERE email LIKE $1 ORDER BY email LIMIT 1`,
      [DEMO_USERS],
    );
    const newWorks = sample
      ? await bcrypt.compare(next, sample.password_hash)
      : false;
    const oldWorks =
      old && sample ? await bcrypt.compare(old, sample.password_hash) : false;
    console.log(`Demo users updated: ${changed}`);
    console.log(`New password accepted: ${newWorks ? 'yes' : 'NO'}`);
    if (old) console.log(`Old password rejected: ${oldWorks ? 'NO' : 'yes'}`);
    if (!newWorks || oldWorks || changed === 0) process.exitCode = 1;
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
