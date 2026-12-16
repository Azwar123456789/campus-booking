import { GearOffer, LessonType } from '@campus-booking/shared';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateLessonDto {
  @IsIn(Object.values(LessonType))
  type!: LessonType;

  @IsISO8601({ strict: true })
  startsAt!: string;

  @IsISO8601({ strict: true })
  endsAt!: string;

  /** 1 for a driving lesson (also enforced by CHK_lessons_driving_capacity_one). */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(40)
  capacity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  /** Required for driving lessons, not allowed for theory (CHK_lessons_transmission_driving_only). */
  @IsOptional()
  @IsIn(Object.values(GearOffer))
  transmission?: GearOffer;

  /** Admins create lessons for an instructor. Instructors always create their own. */
  @IsOptional()
  @IsUUID()
  instructorId?: string;

  /**
   * Optional: book the new lesson directly for this student, in the same transaction. If the booking
   * breaks a rule (overlap, inactive student), nothing is created.
   */
  @IsOptional()
  @IsUUID()
  studentId?: string;

  /** Optional: also create the same lesson 1–12 following weeks. All or nothing. Not with studentId. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(12)
  repeatWeeks?: number;
}
