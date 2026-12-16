'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useState,
} from 'react';
import { Button } from './ui';

interface Success {
  title: string;
  text?: ReactNode;
}

const SuccessContext = createContext<(success: Success) => void>(() => {
  throw new Error('useSuccess outside SuccessProvider');
});

/**
 * One clear confirmation for the whole portal: a centred box with a green tick, a text and OK. Only
 * call it after the API has answered with success. It lives above the pages (in PortalShell), so it
 * stays open even when the form or dialog that asked for it closes or reloads.
 */
export function SuccessProvider({ children }: { children: ReactNode }) {
  const [success, setSuccess] = useState<Success | null>(null);
  const show = useCallback((s: Success) => setSuccess(s), []);
  const close = () => setSuccess(null);
  return (
    <SuccessContext.Provider value={show}>
      {children}
      {success && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-navy/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="success-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
              <svg
                viewBox="0 0 24 24"
                className="h-8 w-8 text-emerald-600"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h2 id="success-title" className="text-lg font-semibold text-navy">
              {success.title}
            </h2>
            {success.text && (
              <div className="mt-2 text-sm text-muted">{success.text}</div>
            )}
            <Button className="mt-6 w-full py-2" onClick={close} autoFocus>
              OK
            </Button>
          </div>
        </div>
      )}
    </SuccessContext.Provider>
  );
}

/** `const success = useSuccess(); … success({ title: 'Tiden er booket', text: '…' })` */
export function useSuccess(): (success: Success) => void {
  return useContext(SuccessContext);
}
