'use client';

import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Button } from './ui';

interface Request {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
}

/**
 * A confirmation dialog for actions with consequences (booking, cancelling). Returns the dialog to
 * render and an async `confirm()` that resolves to the person's answer.
 */
export function useConfirm(): [
  ReactNode,
  (request: Request) => Promise<boolean>,
] {
  const [request, setRequest] = useState<Request | null>(null);
  const resolver = useRef<((answer: boolean) => void) | null>(null);
  const confirm = useCallback(
    (r: Request) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setRequest(r);
      }),
    [],
  );
  const answer = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setRequest(null);
  };
  const dialog = request && (
    <Modal title={request.title} onClose={() => answer(false)}>
      <div className="space-y-3 text-sm">{request.body}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => answer(false)}>
          Fortryd
        </Button>
        <Button
          variant={request.danger ? 'danger' : 'primary'}
          onClick={() => answer(true)}
          autoFocus
        >
          {request.confirmLabel}
        </Button>
      </div>
    </Modal>
  );
  return [dialog, confirm];
}

export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy/40 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-navy">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Luk"
            className="rounded-full px-2 text-xl text-muted hover:bg-surface"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
