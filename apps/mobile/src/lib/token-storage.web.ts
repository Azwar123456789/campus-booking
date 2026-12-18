/**
 * Web build: SecureStore does not exist in a browser. The session is kept in sessionStorage, the same
 * choice as the web portal (apps/web/src/lib/session.ts): it is gone when the tab closes and is never
 * sent automatically like a cookie (no CSRF). A script injected into the page could read it, so the
 * app renders all text through React (escaped) and loads no third-party scripts.
 */
const KEY = 'campus-booking.session';

export const tokenStorage = {
  get: async (): Promise<string | null> => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set: async (value: string): Promise<void> => {
    sessionStorage.setItem(KEY, value);
  },
  remove: async (): Promise<void> => {
    sessionStorage.removeItem(KEY);
  },
};
