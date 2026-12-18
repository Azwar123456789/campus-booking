/**
 * Base URL of the REST API, including /api. Set it in apps/mobile/.env (see .env.example).
 * EXPO_PUBLIC_ variables are copied into the app when it is built, so they must never hold secrets.
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';
