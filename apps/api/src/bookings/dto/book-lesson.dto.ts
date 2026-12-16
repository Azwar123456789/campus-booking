import { Transmission } from '@campus-booking/shared';
import { IsIn, IsOptional, IsUUID } from 'class-validator';

/** POST /api/lessons/:id/bookings – the gear type is needed when the slot offers both (ADR-035). */
export class BookLessonDto {
  @IsOptional()
  @IsIn(Object.values(Transmission))
  transmission?: Transmission;

  /** Only for instructors and admins booking for a student. A student always books for themself. */
  @IsOptional()
  @IsUUID()
  studentId?: string;
}
