import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Lists are always paginated: no endpoint returns unlimited data (Introduction s. 23). */
export const MAX_PAGE_SIZE = 100;

export class PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit: number = 20;
}

/**
 * One page plus whether another one exists. No total count: counting every matching row prevents
 * LIMIT from stopping early and made the lesson list 30x slower (docs/PERFORMANCE.md, E6).
 */
export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  hasMore: boolean;
}
