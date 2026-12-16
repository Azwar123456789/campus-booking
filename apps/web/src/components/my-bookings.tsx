'use client';

import {
  BOOKING_STATUS_LABELS,
  DEFAULT_CANCELLATION_HOURS,
  isPastCancellationDeadline,
} from '@campus-booking/shared';
import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { dateTime, gearLabel, useNow } from '../lib/format';
import type { Instructor, MyBooking } from '../lib/types';
import { lessonUnits, minutes } from '../lib/week';
import { useConfirm } from './confirm';
import { useSuccess } from './success';
import { Button, Card, Notice } from './ui';

const STATUS = BOOKING_STATUS_LABELS;
const CANCEL_HOURS = DEFAULT_CANCELLATION_HOURS;

/** The student's upcoming and earlier bookings of one type, with cancellation and the instructor's notes. */
export function MyBookings({ type }: { type: 'driving' | 'theory' }) {
  const now = useNow();
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const success = useSuccess();
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [dialog, confirm] = useConfirm();
  const nameOf = (id: string) => {
    const i = instructors.data?.find((x) => x.id === id);
    return i ? `${i.firstName} ${i.lastName}` : '';
  };
  const mine = (bookings.data ?? []).filter((b) => b.lesson.type === type);
  const upcoming = mine.filter(
    (b) => b.status === 'booked' && new Date(b.lesson.startsAt).getTime() > now,
  );
  const earlier = mine
    .filter((b) => !upcoming.includes(b))
    .sort((a, b) => b.lesson.startsAt.localeCompare(a.lesson.startsAt));

  async function cancel(b: MyBooking) {
    const ok = await confirm({
      title: 'Afbestil booking',
      confirmLabel: 'Afbestil',
      danger: true,
      body: (
        <>
          <p className="font-medium capitalize">
            {dateTime(b.lesson.startsAt)}
          </p>
          <p>Tiden bliver ledig for andre elever. Det kan ikke fortrydes.</p>
        </>
      ),
    });
    if (!ok) return;
    try {
      await api(`/bookings/${b.id}/cancellation`, { method: 'POST' });
      setMessage(null);
      success({
        title: 'Bookingen er afbestilt',
        text: 'Tiden er nu ledig for andre elever.',
      });
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
    bookings.reload();
  }

  const describe = (b: MyBooking) =>
    [
      type === 'driving'
        ? `${minutes(b.lesson.startsAt, b.lesson.endsAt)} min (${lessonUnits(b.lesson.startsAt, b.lesson.endsAt)} lektioner)`
        : 'Teorihold',
      nameOf(b.lesson.instructorId),
      gearLabel(b.transmission),
      b.lesson.location,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <>
      {dialog}
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {bookings.error && <Notice kind="error">{bookings.error}</Notice>}
      <Card title="Kommende">
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">
            Ingen kommende {type === 'driving' ? 'køretimer' : 'teorihold'}.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((b) => {
              const late = isPastCancellationDeadline(b.lesson.startsAt, now);
              return (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-medium capitalize">
                      {dateTime(b.lesson.startsAt)}
                    </p>
                    <p className="text-sm text-muted">{describe(b)}</p>
                  </div>
                  {late ? (
                    <span className="text-xs text-muted">
                      Under {CANCEL_HOURS} timer til start – kontakt køreskolen
                    </span>
                  ) : (
                    <Button variant="danger" onClick={() => void cancel(b)}>
                      Afbestil
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Tidligere">
        {earlier.length === 0 ? (
          <p className="text-sm text-muted">
            Ingen tidligere {type === 'driving' ? 'køretimer' : 'teorihold'}.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {earlier.map((b) => (
              <li key={b.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium capitalize">
                    {dateTime(b.lesson.startsAt)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs ${
                      b.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-800'
                        : b.status === 'no_show'
                          ? 'bg-red-50 text-red-800'
                          : 'bg-surface text-muted'
                    }`}
                  >
                    {STATUS[b.status]}
                  </span>
                </div>
                <p className="text-muted">{describe(b)}</p>
                {b.instructorNote && (
                  <p className="mt-1 rounded-lg bg-surface px-3 py-2">
                    “{b.instructorNote}”
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
