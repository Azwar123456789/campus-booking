import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../config/env.validation';
import { BOOKING_RULES, BookingRules } from './booking-rules';
import { BookingsService } from './bookings.service';

@Module({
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
  exports: [BookingsService],
})
export class BookingsModule {}
