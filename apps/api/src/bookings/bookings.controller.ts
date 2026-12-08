import { Role } from '@campus-booking/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { BookingsService } from './bookings.service';
import { BookLessonDto } from './dto/book-lesson.dto';
import { Booking } from './entities/booking.entity';

/**
 * Student endpoints. The student id always comes from the verified JWT, never from the
 * request body or URL, so a student cannot book or cancel on behalf of someone else.
 */
@Controller()
@Roles(Role.Student)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** GET /api/bookings → the logged-in student's own bookings, with the lesson. */
  @Get('bookings')
  findMine(@CurrentUser() user: AuthUser): Promise<Booking[]> {
    return this.bookings.findForStudent(user.id);
  }

  /** POST /api/lessons/:lessonId/bookings → 201, or 404/409 with an error code. */
  @Post('lessons/:lessonId/bookings')
  book(
    @CurrentUser() user: AuthUser,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: BookLessonDto,
  ): Promise<Booking> {
    return this.bookings.book(user.id, lessonId, undefined, dto.transmission);
  }

  /**
   * POST /api/bookings/:id/cancellation → 200. Not DELETE: the row is kept with status
   * `cancelled`, so history and progress stay correct (ADR-015).
   */
  @Post('bookings/:id/cancellation')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
  ): Promise<Booking> {
    return this.bookings.cancel(user.id, bookingId);
  }
}
