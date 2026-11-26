import { DataSource } from 'typeorm';
import { loadEnvFiles } from '../config/load-env';
import { validateEnv } from '../config/env.validation';
import { buildDataSourceOptions } from './database.options';

/**
 * Entry point for the TypeORM CLI (`npm run migration:run` etc.).
 * The CLI requires a file that exports exactly one DataSource.
 */
loadEnvFiles();

export default new DataSource(buildDataSourceOptions(validateEnv(process.env)));
