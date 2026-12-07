import { Role } from '@campus-booking/shared';
import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  InstructorView,
  Overview,
  StaffService,
  StudentRow,
} from './staff.service';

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
  students(): Promise<StudentRow[]> {
    return this.staff.students();
  }

  @Get('admin/overview')
  @Roles(Role.Admin)
  overview(): Promise<Overview> {
    return this.staff.overview();
  }
}
