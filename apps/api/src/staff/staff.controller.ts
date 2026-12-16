import { Role } from '@campus-booking/shared';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { Page } from '../common/pagination';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  InstructorView,
  Overview,
  StaffService,
  StudentProfile,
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

  /** GET /api/students – instructors and admins search students (name, e-mail, phone); mine=true = own. */
  @Get('students')
  @Roles(Role.Instructor, Role.Admin)
  searchStudents(
    @CurrentUser() user: AuthUser,
    @Query() query: StudentsQuery,
  ): Promise<Page<StudentRow>> {
    return this.staff.students(query, user);
  }

  /** GET /api/students/:id/profile – contact details and lesson history, for instructors and admins. */
  @Get('students/:id/profile')
  @Roles(Role.Instructor, Role.Admin)
  studentProfile(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StudentProfile> {
    return this.staff.studentProfile(id);
  }

  @Get('admin/overview')
  @Roles(Role.Admin)
  overview(): Promise<Overview> {
    return this.staff.overview();
  }
}
