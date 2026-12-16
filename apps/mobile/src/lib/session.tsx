import type { LoginResponse, PublicUser } from '@campus-booking/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, configureAuth } from './api';
import { tokenStorage } from './token-storage';

export interface Session {
  accessToken: string;
  /** Milliseconds since 1970, from the API's expiresIn. */
  expiresAt: number;
  user: PublicUser;
}

interface SessionContextValue {
  session: Session | null;
  /** True while the stored session is read at app start. */
  isLoading: boolean;
  /** Shown on the login screen, e.g. after the login expired. */
  notice: string | null;
  signIn: (email: string, password: string, portal?: Portal) => Promise<void>;
  signOut: (notice?: string) => void;
}

/** Which login the person chose: the API only lets students in as students and staff as staff. */
export type Portal = 'student' | 'staff';

const SessionContext = createContext<SessionContextValue | null>(null);

/** Holds the logged-in user (student or staff) for the whole app (React context) and keeps it in tokenStorage. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // App start: restore a stored session if it has not expired.
  useEffect(() => {
    tokenStorage
      .get()
      .then((raw) => {
        const stored = raw ? (JSON.parse(raw) as Session) : null;
        if (stored && stored.expiresAt > Date.now()) setSession(stored);
        else if (stored) void tokenStorage.remove();
      })
      .catch(() => undefined)
      .finally(() => setIsLoading(false));
  }, []);

  const signOut = useCallback((message?: string) => {
    setSession(null);
    setNotice(message ?? null);
    void tokenStorage.remove();
  }, []);

  // Every API call uses the current token; a 401 logs the student out.
  useEffect(() => {
    configureAuth(session?.accessToken ?? null, () =>
      signOut('Du er blevet logget ud. Log ind igen.'),
    );
  }, [session, signOut]);

  const signIn = useCallback(
    async (email: string, password: string, portal: Portal = 'student') => {
      // The chosen portal is checked by the API: a staff account in the student login (or the other way
      // round) gets the same 401 as a wrong password, so the login does not reveal anyone's role.
      const result = await api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: { email, password, portal },
      });
      const next: Session = {
        accessToken: result.accessToken,
        expiresAt: Date.now() + result.expiresIn * 1000,
        user: result.user,
      };
      await tokenStorage.set(JSON.stringify(next));
      setNotice(null);
      setSession(next);
    },
    [],
  );

  const value = useMemo(
    () => ({ session, isLoading, notice, signIn, signOut }),
    [session, isLoading, notice, signIn, signOut],
  );
  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value)
    throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
