import { Role } from '@campus-booking/shared';
import { Controller, Get, Query } from '@nestjs/common';
import type { Page } from '../common/pagination';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  InstructorView,
  Overview,
  StaffService,
  StudentRow,
} from './staff.service';
import { StudentsQuery } from './students.query';

@Controller()
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  /** GET /api/instructors – every logged-in role; the student picks an instructor from this list. */
  @Get('instructors')
  instructors(): Promise<InstructorView[]> {
    return this.staff.instructors();
  }

  @Get('admin/students')
  @Roles(Role.Admin)
  students(@Query() query: StudentsQuery): Promise<Page<StudentRow>> {
    return this.staff.students(query);
  }

  @Get('admin/overview')
  @Roles(Role.Admin)
  overview(): Promise<Overview> {
    return this.staff.overview();
  }
}
