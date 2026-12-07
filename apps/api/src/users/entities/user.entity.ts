import { Role } from '@campus-booking/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { StudentProfile } from './student-profile.entity';

@Entity({ name: 'users' })
@Unique('UQ_users_email', ['email'])
// Emails are stored in lower case, so the unique constraint is effectively case-insensitive.
@Check('CHK_users_email_lowercase', `"email" = lower("email")`)
@Unique('UQ_users_booking_slug', ['bookingSlug'])
@Check(
  'CHK_users_booking_slug_format',
  `"booking_slug" IS NULL OR "booking_slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`,
)
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_users' })
  id!: string;

  @Column({ type: 'varchar', length: 254 })
  email!: string;

  /** bcrypt hash, never the password itself (ADR-005). */
  @Column({ name: 'password_hash', type: 'varchar', length: 60 })
  passwordHash!: string;

  @Column({ type: 'enum', enum: Role })
  role!: Role;

  @Column({ name: 'first_name', type: 'varchar', length: 100 })
  firstName!: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100 })
  lastName!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  /** Instructors: the name in the website's "Book køretid" link, ?instructor=<slug> (ADR-035). */
  @Column({ name: 'booking_slug', type: 'varchar', length: 50, nullable: true })
  bookingSlug!: string | null;

  /** Users are deactivated instead of deleted, so their history is kept (ADR-021). */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => StudentProfile, (profile) => profile.user)
  studentProfile?: StudentProfile;
}
