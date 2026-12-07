import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LoginDto {
  // Emails are stored in lower case (CHK_users_email_lowercase).
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  // bcrypt only uses the first 72 bytes of a password.
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;

  /**
   * The booking portal has a student login and a staff login (ADR-035). A student who uses the staff
   * login, or the other way round, gets the same 401 as a wrong password: the response never tells
   * which role an email belongs to. Without `portal` (mobile app, tests) every role may log in.
   */
  @IsOptional()
  @IsIn(['student', 'staff'])
  portal?: 'student' | 'staff';
}
