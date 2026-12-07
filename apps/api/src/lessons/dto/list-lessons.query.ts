import { LessonStatus, LessonType, Transmission } from '@campus-booking/shared';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { PageQuery } from '../../common/pagination';

/** GET /api/lessons?from=&to=&type=&status=&instructorId=&transmission=&onlyAvailable=&page=&limit= */
export class ListLessonsQuery extends PageQuery {
  /** Start of the period (ISO 8601). Default: now. */
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  /** End of the period, exclusive. Default: 14 days after `from`. Max 92 days. */
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;

  @IsOptional()
  @IsIn(Object.values(LessonType))
  type?: LessonType;

  @IsOptional()
  @IsIn(Object.values(LessonStatus))
  status?: LessonStatus;

  @IsOptional()
  @IsUUID()
  instructorId?: string;

  @IsOptional()
  @IsIn(Object.values(Transmission))
  transmission?: Transmission;

  /** Only lessons with at least one free seat. */
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === 'true',
  )
  @IsBoolean()
  onlyAvailable?: boolean;
}
