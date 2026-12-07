import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthUser } from './auth-user';
import { AuthService, LoginResult, PublicUser } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /api/auth/login → 200 with a JWT, or 401 with the same message for every failure. */
  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto): Promise<LoginResult> {
    const result = await this.auth.login(dto.email, dto.password, dto.portal);
    if (!result) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return result;
  }

  /** GET /api/auth/me → the logged-in user, read fresh from the database. */
  @Get('me')
  async me(@CurrentUser() user: AuthUser): Promise<PublicUser> {
    const current = await this.auth.findActiveUser(user.id);
    if (!current) {
      throw new UnauthorizedException();
    }
    return current;
  }
}
