import { IsISO8601, IsOptional, IsUUID } from 'class-validator';

/** GET /api/lessons/calendar?from=&to=&instructorId= – at most 14 days (one or two calendar weeks). */
export class CalendarQuery {
  @IsISO8601({ strict: true })
  from!: string;

  @IsISO8601({ strict: true })
  to!: string;

  /** Admins: one instructor, or everyone when left out. Instructors always see their own calendar. */
  @IsOptional()
  @IsUUID()
  instructorId?: string;
}
