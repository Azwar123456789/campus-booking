import { GearOffer } from '@campus-booking/shared';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** PATCH /api/lessons/:id – change a future lesson that nobody has booked yet. Only given fields change. */
export class UpdateLessonDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;

  /** Empty string removes the meeting place. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  /** Driving lessons only (CHK_lessons_transmission_driving_only). */
  @IsOptional()
  @IsIn(Object.values(GearOffer))
  transmission?: GearOffer;
}
