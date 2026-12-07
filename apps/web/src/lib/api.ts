'use client';

import { useCallback, useEffect, useState } from 'react';
import { clearSession, readSession } from './session';

/** Danish texts for the API's machine-readable error codes (BookingErrorCode). */
const MESSAGES: Record<string, string> = {
  LESSON_FULL: 'Tiden er desværre lige blevet booket af en anden.',
  ALREADY_BOOKED: 'Du har allerede booket denne tid.',
  STUDENT_OVERLAP: 'Du har allerede en anden lektion på det tidspunkt.',
  MAX_ACTIVE_DRIVING: 'Du har nået det maksimale antal kommende køretimer.',
  CANCELLATION_TOO_LATE:
    'Fristen for afbestilling er overskredet. Kontakt køreskolen.',
  LESSON_IN_PAST: 'Tiden er allerede startet.',
  LESSON_NOT_BOOKABLE: 'Tiden kan ikke længere bookes.',
  NOT_CANCELLABLE: 'Bookingen kan ikke afbestilles.',
  INSTRUCTOR_OVERLAP: 'Du har allerede en lektion i det tidsrum.',
  INVALID_LESSON: 'Tjek tidspunkt, varighed og geartype.',
  LESSON_NOT_COMPLETABLE: 'Lektionen kan først afsluttes, når den er startet.',
  LESSON_NOT_CANCELLABLE: 'Lektionen kan ikke aflyses.',
  EVALUATION_NOT_ALLOWED: 'Kun gennemførte køretimer kan evalueres.',
  INVALID_EVALUATION: 'Giv en smiley for hvert vurderingsområde.',
  AREA_CODE_TAKEN: 'Der findes allerede et område med den kode.',
  NOT_YOUR_LESSON: 'Det er ikke din lektion.',
  OUTSIDE_STUDENT_HOURS:
    'Elever kan selv booke køretider med start fra kl. 08.00 til 17.00.',
  GEAR_REQUIRED: 'Vælg manuelt eller automatisk gear.',
  GEAR_NOT_OFFERED: 'Tiden tilbydes ikke med den geartype.',
};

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
    const fallback =
      res.status === 401
        ? 'Forkert e-mail eller adgangskode.'
        : res.status === 403
          ? 'Du har ikke adgang til dette.'
          : 'Noget gik galt. Prøv igen.';
    throw new ApiError(res.status, code, (code && MESSAGES[code]) || fallback);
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
