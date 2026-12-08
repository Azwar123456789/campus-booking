import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ScoreDto {
  @IsUUID()
  areaId!: string;

  /** 1 = 😟 kræver meget øvelse … 5 = 😃 meget selvstændig. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  score!: number;
}

/** PUT /api/bookings/:id/evaluation – one smiley for every active area, plus an optional comment. */
export class EvaluateDto {
  @ValidateNested({ each: true })
  @Type(() => ScoreDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  scores!: ScoreDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class CreateAreaDto {
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(40)
  code!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;
}

/** Only order and active state can change; the wording of an area is fixed once created. */
export class UpdateAreaDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;
}
