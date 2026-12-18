import {
  API_ERROR_MESSAGES,
  fallbackErrorMessage,
} from '@campus-booking/shared';
import { API_URL } from './config';

/** An error from the API, with the HTTP status and the API's error code (e.g. LESSON_FULL). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
  ) {
    super(message);
  }
}

// Set by the SessionProvider: the token sent with every request, and what to do on 401.
let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function configureAuth(
  token: string | null,
  handler: (() => void) | null,
): void {
  accessToken = token;
  onUnauthorized = handler;
}

/**
 * The app's only way to call the API: plain fetch with JSON, the Bearer token and Danish error texts.
 * The business rules (who may book what, and when) stay in the API; the app only shows the result.
 */
export async function api<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH'; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(init.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      null,
      'Kunne ikke kontakte serveren. Tjek din internetforbindelse.',
    );
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON (e.g. a proxy error page): handled by the status code below.
  }

  if (!res.ok) {
    // 401 with a token means the login has expired or the user was deactivated.
    if (res.status === 401 && accessToken) onUnauthorized?.();
    const body = (data ?? {}) as { error?: unknown };
    const code = typeof body.error === 'string' ? body.error : null;
    throw new ApiError(
      res.status,
      code,
      (code && API_ERROR_MESSAGES[code]) || fallbackErrorMessage(res.status),
    );
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Noget gik galt.';
}
