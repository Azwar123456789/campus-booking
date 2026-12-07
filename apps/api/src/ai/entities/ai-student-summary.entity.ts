import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

/**
 * An AI-generated summary of a student's progress, stored as part of the domain model
 * (Introduction: "AI + Databases"). Rows are never updated: a new request adds a new row,
 * so the history shows how the assessment changed over time.
 */
@Entity({ name: 'ai_student_summaries' })
@Check(
  'CHK_ai_student_summaries_summary_length',
  `char_length("summary") BETWEEN 1 AND 4000`,
)
@Check('CHK_ai_student_summaries_source_count', `"source_lesson_count" >= 0`)
@Index('IDX_ai_student_summaries_student_created', ['studentId', 'createdAt'])
export class AiStudentSummary {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_ai_student_summaries',
  })
  id!: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'student_id',
    foreignKeyConstraintName: 'FK_ai_student_summaries_student',
  })
  student!: User;

  @Column({ name: 'requested_by', type: 'uuid' })
  requestedBy!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'requested_by',
    foreignKeyConstraintName: 'FK_ai_student_summaries_requested_by',
  })
  requester!: User;

  /** Which provider produced the text: ollama, openai or fake (tests). */
  @Column({ type: 'varchar', length: 20 })
  provider!: string;

  @Column({ type: 'varchar', length: 100 })
  model!: string;

  @Column({ type: 'text' })
  summary!: string;

  /** How many completed lessons the summary was based on. */
  @Column({ name: 'source_lesson_count', type: 'int' })
  sourceLessonCount!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
