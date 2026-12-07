import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import neo4j, { Driver } from 'neo4j-driver';
import { BookingError, BookingErrorCode } from '../../bookings/booking-errors';
import { EnvironmentVariables } from '../../config/env.validation';

/** One Neo4j driver (a connection pool). Optional: without NEO4J_URI, /api/neo4j answers 503. */
@Injectable()
export class Neo4jConnection implements OnModuleDestroy {
  private readonly logger = new Logger(Neo4jConnection.name);
  private readonly instance: Driver | null;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    const uri = config.get('NEO4J_URI', { infer: true });
    this.instance = uri
      ? neo4j.driver(
          uri,
          neo4j.auth.basic(
            config.get('NEO4J_USER', { infer: true }) ?? 'neo4j',
            config.get('NEO4J_PASSWORD', { infer: true }) ?? '',
          ),
          // Plain JS numbers instead of Neo4j Integer objects (our counts are small).
          { disableLosslessIntegers: true },
        )
      : null;
    if (!this.instance)
      this.logger.log('NEO4J_URI not set: /api/neo4j is disabled');
  }

  get driver(): Driver {
    if (!this.instance) {
      throw new BookingError(
        BookingErrorCode.DatabaseNotConfigured,
        'Neo4j is not configured on this server',
      );
    }
    return this.instance;
  }

  async onModuleDestroy(): Promise<void> {
    await this.instance?.close();
  }
}
