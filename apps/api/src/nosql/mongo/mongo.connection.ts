import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Db, MongoClient } from 'mongodb';
import { BookingError, BookingErrorCode } from '../../bookings/booking-errors';
import { EnvironmentVariables } from '../../config/env.validation';

/**
 * One MongoClient (it is a connection pool) for the whole API. Optional: without MONGODB_URI the
 * API still starts, and /api/mongo answers 503.
 */
@Injectable()
export class MongoConnection implements OnModuleDestroy {
  private readonly logger = new Logger(MongoConnection.name);
  private readonly client: MongoClient | null;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    const uri = config.get('MONGODB_URI', { infer: true });
    this.client = uri ? new MongoClient(uri, { maxPoolSize: 10 }) : null;
    if (!this.client)
      this.logger.log('MONGODB_URI not set: /api/mongo is disabled');
  }

  get mongoClient(): MongoClient {
    if (!this.client) {
      throw new BookingError(
        BookingErrorCode.DatabaseNotConfigured,
        'MongoDB is not configured on this server',
      );
    }
    return this.client;
  }

  /** The database named in the connection string (`/campus`). The driver connects lazily. */
  get db(): Db {
    return this.mongoClient.db();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.close();
  }
}
