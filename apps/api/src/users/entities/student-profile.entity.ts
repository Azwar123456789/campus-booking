import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';
import { User } from './user.entity';

/**
 * Student-only data, kept out of `users` so instructors and admins have no empty columns (1:1, 3NF).
 */
@Entity({ name: 'student_profiles' })
@Check(
  'CHK_student_profiles_goals_non_negative',
  `"driving_lessons_goal" >= 0 AND "theory_lessons_goal" >= 0`,
)
export class StudentProfile {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'PK_student_profiles',
  })
  userId!: string;

  @OneToOne(() => User, (user) => user.studentProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_student_profiles_user',
  })
  user!: User;

  @Column({
    name: 'license_category',
    type: 'varchar',
    length: 5,
    default: 'B',
  })
  licenseCategory!: string;

  @Column({ name: 'driving_lessons_goal', type: 'int', default: 0 })
  drivingLessonsGoal!: number;

  @Column({ name: 'theory_lessons_goal', type: 'int', default: 0 })
  theoryLessonsGoal!: number;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate!: string | null;
}
