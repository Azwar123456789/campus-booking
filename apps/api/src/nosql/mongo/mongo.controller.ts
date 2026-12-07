import { Role } from '@campus-booking/shared';
import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../../auth/auth-user';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { Page } from '../../common/pagination';
import { ListLessonsQuery } from '../../lessons/dto/list-lessons.query';
import type { LessonView } from '../../lessons/lesson-views';
import type { ProgressView } from '../../students/progress.service';
import type { BookingView, StudentBookingView } from '../nosql-views';
import { MongoBookingsService } from './mongo-bookings.service';

/**
 * The same use cases as the Postgres endpoints, on MongoDB (Introduction: "One System – Three Databases",
 * "same endpoints across all three databases"). Same login, same JWT, same ids, same response shapes.
 */
@Controller('mongo')
export class MongoController {
  constructor(private readonly bookings: MongoBookingsService) {}

  @Get('lessons')
  listLessons(
    @CurrentUser() user: AuthUser,
    @Query() query: ListLessonsQuery,
  ): Promise<Page<LessonView>> {
    return this.bookings.listLessons(user, query);
  }

  @Post('lessons/:id/bookings')
  @Roles(Role.Student)
  book(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) lessonId: string,
  ): Promise<BookingView> {
    return this.bookings.book(user.id, lessonId);
  }

  @Post('bookings/:id/cancellation')
  @HttpCode(200)
  @Roles(Role.Student)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.bookings.cancel(user.id, bookingId);
  }

  @Get('bookings')
  @Roles(Role.Student)
  myBookings(@CurrentUser() user: AuthUser): Promise<StudentBookingView[]> {
    return this.bookings.myBookings(user.id);
  }

  @Get('students/:id/progress')
  progress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ProgressView> {
    return this.bookings.progress(user, id);
  }
}
