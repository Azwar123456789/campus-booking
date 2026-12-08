import { Role } from '@campus-booking/shared';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import type { JwtPayload } from './auth-user';

/** Same cost as the seed script. Each +1 doubles the time an attacker needs per guess. */
const BCRYPT_COST = 12;
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // ADR-017

export interface PublicUser {
  id: string;
  email: string;
  role: User['role'];
  firstName: string;
  lastName: string;
}

export interface LoginResult {
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  /**
   * Compared against when the email does not exist, so a wrong email takes as long as a wrong
   * password. Otherwise the response time would reveal which emails are registered.
   */
  private readonly dummyHash = bcrypt.hash('not-a-real-password', BCRYPT_COST);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  /** Returns a token, or null for ANY failure (unknown email, wrong password, deactivated). */
  async login(
    email: string,
    password: string,
    portal?: 'student' | 'staff',
  ): Promise<LoginResult | null> {
    const user = await this.users.findOne({ where: { email } });
    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash ?? (await this.dummyHash),
    );
    if (!user || !passwordMatches || !user.isActive) {
      return null;
    }
    const isStudent = user.role === Role.Student;
    if (
      (portal === 'student' && !isStudent) ||
      (portal === 'staff' && isStudent)
    ) {
      return null;
    }

    const payload: JwtPayload = { sub: user.id, role: user.role };
    return {
      accessToken: await this.jwt.signAsync(payload),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: toPublicUser(user),
    };
  }

  async findActiveUser(id: string): Promise<PublicUser | null> {
    const user = await this.users.findOne({ where: { id, isActive: true } });
    return user ? toPublicUser(user) : null;
  }
}

/** Never send password_hash to a client. */
function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
  };
}
