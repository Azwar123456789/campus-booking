import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid JWT by default (global JwtAuthGuard). Routes that must be open,
 * like login and health, opt out explicitly. Forgetting a decorator therefore fails closed.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
