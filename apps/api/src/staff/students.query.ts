import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PageQuery } from '../common/pagination';

/**
 * GET /api/admin/students and GET /api/students?search=&status=&mine=&page=&limit= – paginated like every
 * list (DB19). The search matches name, e-mail and phone number.
 */
export class StudentsQuery extends PageQuery {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(['active', 'inactive', 'all'])
  status: 'active' | 'inactive' | 'all' = 'active';

  /** GET /api/students?mine=true: only students who have had or have a lesson with the instructor. */
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === 'true' || value === true,
  )
  @IsBoolean()
  mine?: boolean;
}
