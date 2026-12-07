import { LessonStatus, LessonType, Transmission } from '@campus-booking/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Exclusion,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity';
import { User } from '../../users/entities/user.entity';

/**
 * One table for both driving lessons and theory classes (ADR-006).
 * The database itself guarantees valid times, capacity and no double-booked instructor (ADR-007, ADR-016).
 */
@Entity({ name: 'lessons' })
@Check('CHK_lessons_ends_after_starts', `"ends_at" > "starts_at"`)
@Check('CHK_lessons_capacity_positive', `"capacity" >= 1`)
@Check(
  'CHK_lessons_driving_capacity_one',
  `"type" <> 'driving' OR "capacity" = 1`,
)
@Check(
  'CHK_lessons_transmission_driving_only',
  `("type" = 'driving') = ("transmission" IS NOT NULL)`,
)
@Exclusion(
  'EXCL_lessons_instructor_no_overlap',
  `USING gist ("instructor_id" WITH =, tstzrange("starts_at", "ends_at", '[)') WITH &&) WHERE ("status" <> 'cancelled')`,
)
@Index('IDX_lessons_starts_at', ['startsAt'])
export class Lesson {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_lessons' })
  id!: string;

  @Column({ type: 'enum', enum: LessonType })
  type!: LessonType;

  @Column({ name: 'instructor_id', type: 'uuid' })
  instructorId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'instructor_id',
    foreignKeyConstraintName: 'FK_lessons_instructor',
  })
  instructor!: User;

  /** Stored in UTC, shown in Europe/Copenhagen. */
  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ name: 'ends_at', type: 'timestamptz' })
  endsAt!: Date;

  @Column({ type: 'int' })
  capacity!: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location!: string | null;

  /** Manual or automatic car; only for driving lessons (CHK_lessons_transmission_driving_only). */
  @Column({ type: 'enum', enum: Transmission, nullable: true })
  transmission!: Transmission | null;

  @Column({
    type: 'enum',
    enum: LessonStatus,
    default: LessonStatus.Scheduled,
  })
  status!: LessonStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Booking, (booking) => booking.lesson)
  bookings?: Booking[];
}
