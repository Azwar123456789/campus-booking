import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Loads `.env` files into `process.env` without overriding variables that are already set.
 *
 * One loader is used by the app, the TypeORM CLI, the seed script and the tests, so they all
 * read configuration the same way. Locally the file lives in the repo root; scripts run with
 * `apps/api` as working directory, hence `../../.env`. In production there is no file: the
 * variables come from the container environment and this function does nothing.
 */
export function loadEnvFiles(cwd: string = process.cwd()): void {
  for (const file of ['.env', '../../.env']) {
    const path = resolve(cwd, file);
    if (!existsSync(path)) continue;
    const values = parseEnv(readFileSync(path, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
      process.env[key] ??= value;
    }
  }
}
