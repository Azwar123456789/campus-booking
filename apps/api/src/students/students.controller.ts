import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ProgressService, ProgressView } from './progress.service';

@Controller('students')
export class StudentsController {
  constructor(private readonly progress: ProgressService) {}

  /** GET /api/students/:id/progress – the student themself, instructors and admins. */
  @Get(':id/progress')
  getProgress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ProgressView> {
    return this.progress.forStudent(user, id);
  }
}
