import { Role } from '@campus-booking/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateAreaDto,
  EvaluateDto,
  UpdateAreaDto,
} from './dto/evaluation.dto';
import {
  AreaView,
  EvaluationsService,
  EvaluationView,
} from './evaluations.service';

@Controller()
export class EvaluationsController {
  constructor(private readonly evaluations: EvaluationsService) {}

  /** GET /api/evaluation-areas – active areas; admins can add ?includeInactive=true. */
  @Get('evaluation-areas')
  areas(
    @CurrentUser() user: AuthUser,
    @Query('includeInactive', new ParseBoolPipe({ optional: true }))
    includeInactive?: boolean,
  ): Promise<AreaView[]> {
    return this.evaluations.areas(
      user.role === Role.Admin && includeInactive === true,
    );
  }

  @Post('evaluation-areas')
  @Roles(Role.Admin)
  createArea(@Body() dto: CreateAreaDto): Promise<AreaView> {
    return this.evaluations.createArea(dto);
  }

  @Patch('evaluation-areas/:id')
  @Roles(Role.Admin)
  updateArea(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAreaDto,
  ): Promise<AreaView> {
    return this.evaluations.updateArea(id, dto);
  }

  /** PUT /api/bookings/:id/evaluation – the lesson's instructor (or an admin), after completion. */
  @Put('bookings/:id/evaluation')
  @Roles(Role.Instructor, Role.Admin)
  evaluate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EvaluateDto,
  ): Promise<EvaluationView> {
    return this.evaluations.evaluate(user, id, dto);
  }

  /** GET /api/students/:id/evaluations – the student themself, instructors and admins. */
  @Get('students/:id/evaluations')
  forStudent(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<EvaluationView[]> {
    return this.evaluations.forStudent(user, id);
  }
}
