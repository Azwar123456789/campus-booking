import { Role } from '@campus-booking/shared';
import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AiSummariesService, AiSummaryView } from './ai-summaries.service';

@Controller('students/:id/ai-summaries')
export class AiSummariesController {
  constructor(private readonly summaries: AiSummariesService) {}

  /** POST /api/students/:id/ai-summaries → 201 with a new, stored summary (instructors and admins). */
  @Post()
  @Roles(Role.Instructor, Role.Admin)
  generate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AiSummaryView> {
    return this.summaries.generate(user, id);
  }

  /** GET /api/students/:id/ai-summaries → the latest summaries; a student sees only their own. */
  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AiSummaryView[]> {
    return this.summaries.list(user, id);
  }
}
