import { DEFAULT_CANCELLATION_HOURS } from '@campus-booking/shared';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export const NODE_ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type NodeEnvironment = (typeof NODE_ENVIRONMENTS)[number];

/**
 * Every environment variable the API reads. Validated once at startup, so a missing or
 * malformed value stops the process immediately instead of failing later at runtime.
 */
export class EnvironmentVariables {
  @IsIn(NODE_ENVIRONMENTS)
  NODE_ENV: NodeEnvironment = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  DATABASE_HOST!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  DATABASE_PORT: number = 5432;

  /** The application's own login: least privilege, no DDL, no DELETE (ADR-028). */
  @IsString()
  @IsNotEmpty()
  DATABASE_USER!: string;

  @IsString()
  @IsNotEmpty()
  DATABASE_PASSWORD!: string;

  /** Owns the schema; runs migrations, seed and test setup. Not used by the running API (ADR-028). */
  @IsOptional()
  @IsString()
  DATABASE_MIGRATOR_USER?: string;

  @IsOptional()
  @IsString()
  DATABASE_MIGRATOR_PASSWORD?: string;

  /** Superuser; only used by `db:roles` to create and maintain the other roles (ADR-028). */
  @IsOptional()
  @IsString()
  DATABASE_ADMIN_USER?: string;

  @IsOptional()
  @IsString()
  DATABASE_ADMIN_PASSWORD?: string;

  /** Read-only: DataGrip, reports and the source side of the NoSQL migrator (ADR-028). */
  @IsOptional()
  @IsString()
  DATABASE_READONLY_USER?: string;

  @IsOptional()
  @IsString()
  DATABASE_READONLY_PASSWORD?: string;

  @IsString()
  @IsNotEmpty()
  DATABASE_NAME!: string;

  /** Signs and verifies JWTs (ADR-017). At least 32 characters; generate with `openssl rand -hex 32`. */
  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  /**
   * Browser origins allowed to call the API from another address, comma-separated (ADR-037). Only for
   * the mobile app's web build in development, e.g. http://localhost:8081. Unset = no CORS headers, as
   * in production, where the portal calls the API on its own address and the native app needs no CORS.
   */
  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  /** Provisional booking rules (ADR-018). */
  @IsInt()
  @Min(0)
  BOOKING_CANCELLATION_HOURS: number = DEFAULT_CANCELLATION_HOURS;

  @IsInt()
  @Min(1)
  BOOKING_MAX_ACTIVE_DRIVING: number = 3;

  /** MongoDB for the API: least-privilege login campus_app (ADR-032). Unset = /api/mongo answers 503. */
  @IsOptional()
  @IsString()
  MONGODB_URI?: string;

  /** MongoDB for the NoSQL migrator: campus_migrator (readWrite + dbAdmin). */
  @IsOptional()
  @IsString()
  MONGODB_MIGRATOR_URI?: string;

  /** Neo4j (ADR-032). Unset = /api/neo4j answers 503. */
  @IsOptional()
  @IsString()
  NEO4J_URI?: string;

  @IsOptional()
  @IsString()
  NEO4J_USER?: string;

  @IsOptional()
  @IsString()
  NEO4J_PASSWORD?: string;

  /** AI summaries (ADR-030). `disabled` answers 503; `fake` is deterministic and used in tests and CI. */
  @IsIn(['disabled', 'fake', 'ollama', 'openai'])
  AI_PROVIDER: 'disabled' | 'fake' | 'ollama' | 'openai' = 'disabled';

  /** Model name; defaults per provider (ollama: llama3.2:3b, openai: gpt-4o-mini). */
  @IsOptional()
  @IsString()
  AI_MODEL?: string;

  /** Base URL; defaults per provider (http://localhost:11434, https://api.openai.com/v1). */
  @IsOptional()
  @IsString()
  AI_BASE_URL?: string;

  /** Only for openai. Never committed; set as a secret in production. */
  @IsOptional()
  @IsString()
  AI_API_KEY?: string;

  @IsInt()
  @Min(1000)
  AI_TIMEOUT_MS: number = 30000;

  /** Only needed by the seed script (ADR-022). */
  @IsOptional()
  @IsString()
  SEED_DEMO_PASSWORD?: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
    excludeExtraneousValues: false,
  });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return env;
}
