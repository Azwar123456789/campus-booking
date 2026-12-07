import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';

export class CompleteLessonDto {
  /** Students who did not show up. Everyone else with an active booking is marked completed. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsUUID('all', { each: true })
  noShowStudentIds?: string[];
}
