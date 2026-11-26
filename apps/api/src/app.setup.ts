import { INestApplication, ValidationPipe } from '@nestjs/common';

/**
 * Global HTTP setup shared by main.ts and the e2e tests, so tests run the app exactly as in production.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  // ADR-014: reject unknown fields and convert input to the DTO types.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
}
