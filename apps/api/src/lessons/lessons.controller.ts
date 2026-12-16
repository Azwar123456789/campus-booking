import { Role } from '@campus-booking/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Page } from '../common/pagination';
import { CalendarQuery } from './dto/calendar.query';
import { CompleteLessonDto } from './dto/complete-lesson.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { InstructorNoteDto } from './dto/instructor-note.dto';
import { ListLessonsQuery } from './dto/list-lessons.query';
import type {
  CalendarLessonView,
  CompletionResult,
  CreatedLessonView,
  LessonCancellationResult,
  LessonView,
  ParticipantView,
} from './lesson-views';
import { LessonsService } from './lessons.service';

@Controller('lessons')
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  /** GET /api/lessons – every logged-in role; students only see bookable lessons. Paginated. */
  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListLessonsQuery,
  ): Promise<Page<LessonView>> {
    return this.lessons.list(user, query);
  }

  /** GET /api/lessons/calendar – instructors their own week, admins any or all instructors. */
  @Get('calendar')
  @Roles(Role.Instructor, Role.Admin)
  calendar(
    @CurrentUser() user: AuthUser,
    @Query() query: CalendarQuery,
  ): Promise<CalendarLessonView[]> {
    return this.lessons.calendar(user, query);
  }

  /**
   * POST /api/lessons → 201, or 409 INSTRUCTOR_OVERLAP from the database's EXCLUDE constraint.
   * Optional: repeatWeeks (weekly copies) or studentId (book it directly for a student).
   */
  @Post()
  @Roles(Role.Instructor, Role.Admin)
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateLessonDto,
  ): Promise<CreatedLessonView> {
    return this.lessons.create(user, dto);
  }

  /** PATCH /api/lessons/:id → 200; only future lessons without bookings (409 LESSON_HAS_BOOKINGS). */
  @Patch(':id')
  @Roles(Role.Instructor, Role.Admin)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLessonDto,
  ): Promise<LessonView> {
    return this.lessons.update(user, id, dto);
  }

  /** GET /api/lessons/:id/participants – the lesson's own instructor or an admin. */
  @Get(':id/participants')
  @Roles(Role.Instructor, Role.Admin)
  participants(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ParticipantView[]> {
    return this.lessons.participants(user, id);
  }

  /** POST /api/lessons/:id/completion – lesson + bookings in one transaction. */
  @Post(':id/completion')
  @HttpCode(200)
  @Roles(Role.Instructor, Role.Admin)
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteLessonDto,
  ): Promise<CompletionResult> {
    return this.lessons.complete(user, id, dto);
  }

  /** POST /api/lessons/:id/cancellation – lesson + active bookings in one transaction. */
  @Post(':id/cancellation')
  @HttpCode(200)
  @Roles(Role.Instructor, Role.Admin)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LessonCancellationResult> {
    return this.lessons.cancel(user, id);
  }

  /** PUT /api/lessons/:id/bookings/:bookingId/note – feedback after the lesson. */
  @Put(':id/bookings/:bookingId/note')
  @Roles(Role.Instructor, Role.Admin)
  setNote(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: InstructorNoteDto,
  ): Promise<ParticipantView> {
    return this.lessons.setNote(user, id, bookingId, dto.note);
  }
}
