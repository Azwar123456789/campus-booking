import type { Role } from '@campus-booking/shared';

/** What we put in the JWT. `sub` (subject) is the standard claim for "who this token is about". */
export interface JwtPayload {
  sub: string;
  role: Role;
}

/** The authenticated user that guards and controllers see on `request.user`. */
export interface AuthUser {
  id: string;
  role: Role;
}
