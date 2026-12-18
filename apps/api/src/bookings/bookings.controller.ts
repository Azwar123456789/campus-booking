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
import { BookingError, BookingErrorCode } from './booking-errors';
import { BookingsService } from './bookings.service';
import { BookLessonDto } from './dto/book-lesson.dto';
import { Booking } from './entities/booking.entity';

/**
 * Student endpoints. For a student, the student id always comes from the verified JWT, never from
 * the request body or URL, so a student cannot book or cancel on behalf of someone else. Only the
 * booking route is also open to staff, who book for a student they name.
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

  /**
   * POST /api/lessons/:lessonId/bookings → 201, or 404/409 with an error code.
   * A student books for themself (any studentId in the body is ignored). An instructor (own lessons)
   * or an admin books for the student given in `studentId`.
   */
  @Post('lessons/:lessonId/bookings')
  @Roles(Role.Student, Role.Instructor, Role.Admin)
  book(
    @CurrentUser() user: AuthUser,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: BookLessonDto,
  ): Promise<Booking> {
    if (user.role === Role.Student) {
      return this.bookings.book(user.id, lessonId, undefined, dto.transmission);
    }
    // Without a student, staff would be booking for themself: only students can (403, as before).
    if (!dto.studentId) {
      throw new BookingError(
        BookingErrorCode.NotAStudent,
        'Only students can book lessons; staff must give studentId',
      );
    }
    return this.bookings.book(
      dto.studentId,
      lessonId,
      undefined,
      dto.transmission,
      user,
    );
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
