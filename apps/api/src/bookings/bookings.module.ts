import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../config/env.validation';
import { BOOKING_RULES, BookingRules } from './booking-rules';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  controllers: [BookingsController],
  providers: [
    BookingsService,
    {
      provide: BOOKING_RULES,
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<EnvironmentVariables, true>,
      ): BookingRules => ({
        cancellationHours: config.get('BOOKING_CANCELLATION_HOURS', {
          infer: true,
        }),
        maxActiveDriving: config.get('BOOKING_MAX_ACTIVE_DRIVING', {
          infer: true,
        }),
      }),
    },
  ],
  exports: [BookingsService, BOOKING_RULES],
})
export class BookingsModule {}
