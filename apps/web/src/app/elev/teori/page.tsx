'use client';

import { useState } from 'react';
import { useConfirm } from '../../../components/confirm';
import Link from 'next/link';
import { PageHeader } from '../../../components/portal-shell';
import { useSuccess } from '../../../components/success';
import { Button, Card, Notice } from '../../../components/ui';
import { api, errorText, useApi } from '../../../lib/api';
import { DAY, dateTime, iso } from '../../../lib/format';
import type { LessonView, Page } from '../../../lib/types';

export default function Theory() {
  const [period] = useState(() => ({
    from: iso(60 * 60 * 1000),
    to: iso(42 * DAY),
  }));
  const query = new URLSearchParams({
    type: 'theory',
    onlyAvailable: 'true',
    limit: '30',
    ...period,
  });
  const classes = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  const success = useSuccess();
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [dialog, confirm] = useConfirm();

  async function join(l: LessonView) {
    const ok = await confirm({
      title: 'Tilmeld teorihold',
      confirmLabel: 'Tilmeld',
      body: (
        <>
          <p className="font-medium capitalize">{dateTime(l.startsAt)}</p>
          <p className="text-muted">{l.location}</p>
          <p>{l.seatsLeft} ledige pladser.</p>
        </>
      ),
    });
    if (!ok) return;
    try {
      await api(`/lessons/${l.id}/bookings`, { method: 'POST', body: {} });
      setMessage(null);
      success({
        title: 'Du er tilmeldt teori',
        text: <span className="capitalize">{dateTime(l.startsAt)}</span>,
      });
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
    classes.reload();
  }

  return (
    <>
      {dialog}
      <PageHeader
        title="Book teori"
        intro="Teorihold med ledige pladser. Fremmøde registreres af underviseren."
        actions={
          <Link
            href="/elev/tider"
            className="rounded-full border border-navy/20 bg-white px-4 py-1.5 text-sm font-semibold text-navy hover:bg-brand-light"
          >
            Mine bookinger
          </Link>
        }
      />
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      <Card title="Hold med ledige pladser">
        <ul className="divide-y divide-line">
          {(classes.data?.items ?? []).map((l) => (
            <li
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <span>
                <span className="font-medium capitalize">
                  {dateTime(l.startsAt)}
                </span>
                <span className="text-muted">
                  {' '}
                  · {l.instructor.firstName} · {l.seatsLeft} ledige pladser
                </span>
              </span>
              <Button variant="secondary" onClick={() => void join(l)}>
                Tilmeld
              </Button>
            </li>
          ))}
        </ul>
        {classes.data?.items.length === 0 && (
          <p className="text-sm text-muted">
            Ingen teorihold med ledige pladser.
          </p>
        )}
      </Card>
    </>
  );
}
