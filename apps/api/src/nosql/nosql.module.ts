import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { MongoBookingsService } from './mongo/mongo-bookings.service';
import { MongoController } from './mongo/mongo.controller';
import { MongoConnection } from './mongo/mongo.connection';
import { Neo4jBookingsService } from './neo4j/neo4j-bookings.service';
import { Neo4jController } from './neo4j/neo4j.controller';
import { Neo4jConnection } from './neo4j/neo4j.connection';

/**
 * MongoDB and Neo4j behind the same API (ADR-032). Postgres stays the system of record: login,
 * users and lesson administration live there, and the migrator copies data across.
 */
@Module({
  imports: [BookingsModule],
  controllers: [MongoController, Neo4jController],
  providers: [
    MongoConnection,
    Neo4jConnection,
    MongoBookingsService,
    Neo4jBookingsService,
  ],
  exports: [MongoConnection, Neo4jConnection],
})
export class NosqlModule {}
