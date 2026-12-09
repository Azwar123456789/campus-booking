'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  API_ERROR_MESSAGES,
  fallbackErrorMessage,
} from '@campus-booking/shared';
import { clearSession, readSession } from './session';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const session = readSession();
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: {
      ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      ...(init.body !== undefined
        ? { 'Content-Type': 'application/json' }
        : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && session) clearSession();
    const body = (data ?? {}) as {
      error?: string;
      message?: string | string[];
    };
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
  return error instanceof ApiError
    ? error.message
    : 'Kunne ikke kontakte serveren.';
}

/** Loads `path` (skipped while null) and reloads when `reload()` is called. */
export function useApi<T>(path: string | null): {
  data: T | undefined;
  error: string | null;
  reload: () => void;
} {
  const [state, setState] = useState<{
    path: string | null;
    data?: T;
    error: string | null;
  }>({
    path: null,
    error: null,
  });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let active = true;
    api<T>(path).then(
      (data) => active && setState({ path, data, error: null }),
      (error: unknown) => active && setState({ path, error: errorText(error) }),
    );
    return () => {
      active = false;
    };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.path === path;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    reload,
  };
}
