'use client';

import {
  BOOKING_STATUS_LABELS,
  type BookingFilter,
  DEFAULT_CANCELLATION_HOURS,
  groupBookings,
  isPastCancellationDeadline,
} from '@campus-booking/shared';
import Link from 'next/link';
import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { dateTime, gearLabel, useNow } from '../lib/format';
import type { Instructor, MyBooking } from '../lib/types';
import { lessonUnits, minutes } from '../lib/week';
import { useConfirm } from './confirm';
import { useSuccess } from './success';
import { Button, Card, Notice } from './ui';

const FILTERS: { value: BookingFilter; label: string }[] = [
  { value: 'all', label: 'Alle' },
  { value: 'driving', label: 'Kørsel' },
  { value: 'theory', label: 'Teori' },
];

/** Driving and theory look different everywhere: icon and colour. */
export function LessonTypeBadge({ type }: { type: 'driving' | 'theory' }) {
  return type === 'driving' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-navy">
      <span aria-hidden="true">🚗</span> Kørsel
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
      <span aria-hidden="true">📖</span> Teori
    </span>
  );
}

/**
 * All of the student's bookings, driving and theory together, in three groups (the same grouping as
 * the mobile app, groupBookings in @campus-booking/shared) with a filter on Alle, Kørsel and Teori.
 */
export function MyBookings() {
  const now = useNow();
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const success = useSuccess();
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialog, confirm] = useConfirm();
  const nameOf = (id: string) => {
    const i = instructors.data?.find((x) => x.id === id);
    return i ? `${i.firstName} ${i.lastName}` : '';
  };
  const groups = groupBookings(bookings.data ?? [], now, filter);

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
          <p>
            {b.lesson.type === 'driving'
              ? 'Tiden bliver ledig for andre elever.'
              : 'Din plads på holdet bliver ledig.'}{' '}
            Det kan ikke fortrydes.
          </p>
        </>
      ),
    });
    if (!ok) return;
    setBusyId(b.id);
    try {
      await api(`/bookings/${b.id}/cancellation`, { method: 'POST' });
      setError(null);
      success({
        title: 'Bookingen er afbestilt',
        text: <span className="capitalize">{dateTime(b.lesson.startsAt)}</span>,
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
    bookings.reload();
  }

  const describe = (b: MyBooking) =>
    [
      b.lesson.type === 'driving'
        ? `${minutes(b.lesson.startsAt, b.lesson.endsAt)} min (${lessonUnits(b.lesson.startsAt, b.lesson.endsAt)} lektioner)`
        : null,
      nameOf(b.lesson.instructorId),
      gearLabel(b.transmission),
      b.lesson.location,
    ]
      .filter(Boolean)
      .join(' · ');

  const row = (b: MyBooking, action?: React.ReactNode) => (
    <li
      key={b.id}
      className="flex flex-wrap items-center justify-between gap-3 py-3"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <LessonTypeBadge type={b.lesson.type} />
          <span className="font-medium capitalize">
            {dateTime(b.lesson.startsAt)}
          </span>
        </div>
        <p className="text-sm text-muted">{describe(b)}</p>
        {b.instructorNote && (
          <p className="rounded-lg bg-surface px-3 py-2 text-sm">
            “{b.instructorNote}”
          </p>
        )}
      </div>
      {action}
    </li>
  );

  const empty = (what: string) => (
    <p className="text-sm text-muted">
      Ingen {what}
      {filter === 'driving'
        ? ' køretimer'
        : filter === 'theory'
          ? ' teorihold'
          : ''}
      .
    </p>
  );

  return (
    <>
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex rounded-full border border-line bg-white p-1"
          role="tablist"
        >
          {FILTERS.map((f) => (
            <button
              key={f.value}
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                filter === f.value
                  ? 'bg-navy text-white'
                  : 'text-navy hover:bg-brand-light'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/elev/book"
            className="rounded-full bg-cta px-4 py-1.5 text-sm font-semibold text-navy hover:bg-cta-dark"
          >
            + Book køretid
          </Link>
          <Link
            href="/elev/teori"
            className="rounded-full border border-navy/20 bg-white px-4 py-1.5 text-sm font-semibold text-navy hover:bg-brand-light"
          >
            + Book teori
          </Link>
        </div>
      </div>
      <Notice kind="error">{error ?? bookings.error}</Notice>
      {!bookings.data && !bookings.error && (
        <p className="text-sm text-muted">Indlæser …</p>
      )}
      {bookings.data && (
        <>
          <Card title={`Kommende (${groups.upcoming.length})`}>
            {groups.upcoming.length === 0 ? (
              empty('kommende')
            ) : (
              <ul className="divide-y divide-line">
                {groups.upcoming.map((b) =>
                  row(
                    b,
                    isPastCancellationDeadline(b.lesson.startsAt, now) ? (
                      <span className="text-xs text-muted">
                        Under {DEFAULT_CANCELLATION_HOURS} timer til start –
                        kontakt køreskolen
                      </span>
                    ) : (
                      <Button
                        variant="danger"
                        disabled={busyId === b.id}
                        onClick={() => void cancel(b)}
                      >
                        {busyId === b.id ? 'Afbestiller …' : 'Afbestil'}
                      </Button>
                    ),
                  ),
                )}
              </ul>
            )}
          </Card>
          <Card title={`Tidligere (${groups.earlier.length})`}>
            {groups.earlier.length === 0 ? (
              empty('tidligere')
            ) : (
              <ul className="divide-y divide-line">
                {groups.earlier.map((b) =>
                  row(
                    b,
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs ${
                        b.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-800'
                          : b.status === 'no_show'
                            ? 'bg-red-50 text-red-800'
                            : 'bg-surface text-muted'
                      }`}
                    >
                      {BOOKING_STATUS_LABELS[b.status]}
                    </span>,
                  ),
                )}
              </ul>
            )}
          </Card>
          <Card title={`Afbestilte (${groups.cancelled.length})`}>
            {groups.cancelled.length === 0 ? (
              empty('afbestilte')
            ) : (
              <ul className="divide-y divide-line">
                {groups.cancelled.map((b) =>
                  row(
                    b,
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs text-muted">
                      {b.lesson.status === 'cancelled'
                        ? 'Aflyst af skolen'
                        : 'Afbestilt'}
                    </span>,
                  ),
                )}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
