import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { EvaluationArea } from './evaluation-area.entity';
import { LessonEvaluation } from './lesson-evaluation.entity';

/** One smiley (1–5) for one area in one evaluation. */
@Entity({ name: 'lesson_evaluation_scores' })
@Check('CHK_lesson_evaluation_scores_range', `"score" BETWEEN 1 AND 5`)
export class LessonEvaluationScore {
  @PrimaryColumn({
    name: 'booking_id',
    type: 'uuid',
    primaryKeyConstraintName: 'PK_lesson_evaluation_scores',
  })
  bookingId!: string;

  @PrimaryColumn({
    name: 'area_id',
    type: 'uuid',
    primaryKeyConstraintName: 'PK_lesson_evaluation_scores',
  })
  areaId!: string;

  @ManyToOne(() => LessonEvaluation, (e) => e.scores, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'booking_id',
    foreignKeyConstraintName: 'FK_lesson_evaluation_scores_evaluation',
  })
  evaluation!: LessonEvaluation;

  @ManyToOne(() => EvaluationArea, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'area_id',
    foreignKeyConstraintName: 'FK_lesson_evaluation_scores_area',
  })
  area!: EvaluationArea;

  @Column({ type: 'smallint' })
  score!: number;
}
