import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';

@Module({
  // BookingsService books a new lesson for a student in the same transaction as the lesson.
  imports: [BookingsModule],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule {}
