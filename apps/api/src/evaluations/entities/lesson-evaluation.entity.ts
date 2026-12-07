import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity';
import { User } from '../../users/entities/user.entity';
import { LessonEvaluationScore } from './lesson-evaluation-score.entity';

/** The instructor's evaluation of one student's participation in one driving lesson (ADR-035). */
@Entity({ name: 'lesson_evaluations' })
export class LessonEvaluation {
  @PrimaryColumn({
    name: 'booking_id',
    type: 'uuid',
    primaryKeyConstraintName: 'PK_lesson_evaluations',
  })
  bookingId!: string;

  // ManyToOne, not OneToOne: the primary key already makes it 1:1, and OneToOne would add a second
  // unique index on the same column.
  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'booking_id',
    foreignKeyConstraintName: 'FK_lesson_evaluations_booking',
  })
  booking!: Booking;

  @Column({ name: 'evaluated_by', type: 'uuid' })
  evaluatedBy!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'evaluated_by',
    foreignKeyConstraintName: 'FK_lesson_evaluations_evaluated_by',
  })
  evaluator!: User;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  comment!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => LessonEvaluationScore, (s) => s.evaluation)
  scores?: LessonEvaluationScore[];
}
