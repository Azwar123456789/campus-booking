import { BookingStatus, Transmission } from '@campus-booking/shared';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Lesson } from '../../lessons/entities/lesson.entity';
import { User } from '../../users/entities/user.entity';

/**
 * A student's seat on a lesson. Cancelling sets a status instead of deleting the row (PLAN.md).
 */
@Entity({ name: 'bookings' })
// A student can hold at most one active booking per lesson (ADR-007 layer 2).
@Index('UQ_bookings_active_lesson_student', ['lessonId', 'studentId'], {
  unique: true,
  where: `"status" = 'booked'`,
})
@Index('IDX_bookings_student_id', ['studentId'])
@Index('IDX_bookings_lesson_id', ['lessonId'])
@Check(
  'CHK_bookings_note_after_lesson',
  `"instructor_note" IS NULL OR "status" IN ('completed', 'no_show')`,
)
@Check(
  'CHK_bookings_cancelled_at_matches_status',
  `("status" = 'cancelled') = ("cancelled_at" IS NOT NULL)`,
)
export class Booking {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_bookings' })
  id!: string;

  @Column({ name: 'lesson_id', type: 'uuid' })
  lessonId!: string;

  @ManyToOne(() => Lesson, (lesson) => lesson.bookings, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'lesson_id',
    foreignKeyConstraintName: 'FK_bookings_lesson',
  })
  lesson!: Lesson;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'student_id',
    foreignKeyConstraintName: 'FK_bookings_student',
  })
  student!: User;

  @Column({
    type: 'enum',
    enum: BookingStatus,
    default: BookingStatus.Booked,
  })
  status!: BookingStatus;

  @Column({ name: 'booked_at', type: 'timestamptz', default: () => 'now()' })
  bookedAt!: Date;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

  /** The instructor's feedback after the lesson (ADR-029). Also the input for AI summaries. */
  @Column({
    name: 'instructor_note',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  instructorNote!: string | null;

  /** The gear type the student drives in; null for theory (ADR-035). */
  @Column({ type: 'enum', enum: Transmission, nullable: true })
  transmission!: Transmission | null;
}
