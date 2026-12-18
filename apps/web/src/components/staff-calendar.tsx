'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { dateTime, gearLabel, useNow } from '../lib/format';
import type { CalendarLesson } from '../lib/types';
import { addDays, lessonUnits, minutes, startOfWeek } from '../lib/week';
import { Modal, useConfirm } from './confirm';
import { EditLesson } from './edit-lesson';
import { useSuccess } from './success';
import { LessonActions } from './lesson-actions';
import { Button, Notice } from './ui';
import {
  type CalendarEvent,
  type EventKind,
  Legend,
  WeekCalendar,
  WeekNav,
} from './week-calendar';

const STATUS = {
  booked: 'Booket',
  completed: 'Mødt',
  no_show: 'Udeblevet',
} as const;

function kindOf(l: CalendarLesson): EventKind {
  if (l.status === 'cancelled') return 'cancelled';
  if (l.type === 'theory') return 'theory';
  if (l.status === 'completed') return 'completed';
  return l.participants.length > 0 ? 'booked' : 'free';
}

function titleOf(l: CalendarLesson, showInstructor: boolean): CalendarEvent {
  const names = l.participants.map(
    (p) => `${p.student.firstName} ${p.student.lastName}`,
  );
  const who = showInstructor ? `${l.instructor.firstName} · ` : '';
  if (l.type === 'theory') {
    const attended = l.participants.filter(
      (p) => p.status === 'completed',
    ).length;
    return {
      id: l.id,
      start: l.startsAt,
      end: l.endsAt,
      kind: kindOf(l),
      title: 'Teori',
      subtitle: `${who}${l.status === 'completed' ? `${attended} mødt` : `${l.participants.length}/${l.capacity} tilmeldt`}`,
    };
  }
  return {
    id: l.id,
    start: l.startsAt,
    end: l.endsAt,
    kind: kindOf(l),
    title: names[0] ?? (l.status === 'cancelled' ? 'Aflyst' : 'Ledig'),
    subtitle: `${who}${gearLabel(l.participants[0]?.transmission ?? l.transmission)}`,
  };
}

/**
 * The staff week calendar (instructor: own; admin: one or all instructors). Free, booked, completed,
 * cancelled and theory look different; a click opens the lesson with its participants and actions.
 */
export function StaffCalendar({
  instructorId,
  showInstructor,
}: {
  instructorId?: string;
  showInstructor: boolean;
}) {
  const now = useNow();
  const [week, setWeek] = useState(() => startOfWeek(new Date(now)));
  const query = new URLSearchParams({
    from: week.toISOString(),
    to: addDays(week, 7).toISOString(),
    ...(instructorId ? { instructorId } : {}),
  });
  const lessons = useApi<CalendarLesson[]>(
    `/lessons/calendar?${query.toString()}`,
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, confirm] = useConfirm();
  const success = useSuccess();
  const open = lessons.data?.find((l) => l.id === openId) ?? null;

  async function cancel(l: CalendarLesson) {
    const ok = await confirm({
      title: 'Aflys lektionen',
      confirmLabel: 'Aflys lektionen',
      danger: true,
      body: (
        <>
          <p className="font-medium capitalize">{dateTime(l.startsAt)}</p>
          <p>
            {l.participants.length > 0
              ? `${l.participants.length} booking(er) bliver aflyst sammen med lektionen.`
              : 'Tiden fjernes fra elevernes booking.'}{' '}
            Det kan ikke fortrydes.
          </p>
        </>
      ),
    });
    if (!ok) return;
    try {
      const result = await api<{ cancelledBookings: number }>(
        `/lessons/${l.id}/cancellation`,
        { method: 'POST' },
      );
      setOpenId(null);
      success({
        title: 'Lektionen er aflyst',
        text:
          result.cancelledBookings > 0
            ? `${result.cancelledBookings} booking(er) er aflyst sammen med lektionen.`
            : 'Tiden kan ikke længere bookes.',
      });
    } catch (e) {
      setError(errorText(e));
    }
    lessons.reload();
  }

  return (
    <>
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WeekNav week={week} onChange={setWeek} />
        <Legend
          kinds={['free', 'booked', 'completed', 'cancelled', 'theory']}
        />
      </div>
      {(error || lessons.error) && (
        <Notice kind="error">{error ?? lessons.error}</Notice>
      )}
      <WeekCalendar
        week={week}
        events={(lessons.data ?? []).map((l) => titleOf(l, showInstructor))}
        onSelect={setOpenId}
        today={now}
      />
      {open && (
        <Modal
          title={open.type === 'driving' ? 'Køretime' : 'Teorihold'}
          onClose={() => setOpenId(null)}
          wide
        >
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
            <dt className="text-muted">Tid</dt>
            <dd className="capitalize">
              {dateTime(open.startsAt)} · {minutes(open.startsAt, open.endsAt)}{' '}
              min
              {open.type === 'driving' &&
                ` (${lessonUnits(open.startsAt, open.endsAt)} lektioner)`}
            </dd>
            <dt className="text-muted">Kørelærer</dt>
            <dd>
              {open.instructor.firstName} {open.instructor.lastName}
            </dd>
            {open.transmission && (
              <>
                <dt className="text-muted">Tilbyder</dt>
                <dd>{gearLabel(open.transmission)}</dd>
              </>
            )}
            {open.location && (
              <>
                <dt className="text-muted">Mødested</dt>
                <dd>{open.location}</dd>
              </>
            )}
            <dt className="text-muted">Status</dt>
            <dd>
              {open.status === 'scheduled'
                ? 'Planlagt'
                : open.status === 'completed'
                  ? 'Gennemført'
                  : 'Aflyst'}
            </dd>
          </dl>
          <h3 className="mt-5 text-sm font-semibold text-navy">
            {open.type === 'theory'
              ? `Deltagere (${open.participants.length}/${open.capacity})`
              : 'Elev'}
          </h3>
          {open.participants.length === 0 ? (
            <p className="text-sm text-muted">Ingen elever.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line text-sm">
              {open.participants.map((p) => (
                <li key={p.bookingId} className="flex justify-between py-1.5">
                  <span>
                    {p.student.firstName} {p.student.lastName}
                    {p.transmission && (
                      <span className="text-muted">
                        {' '}
                        · {gearLabel(p.transmission)}
                      </span>
                    )}
                  </span>
                  <span className="text-muted">{STATUS[p.status]}</span>
                </li>
              ))}
            </ul>
          )}
          {open.status !== 'cancelled' &&
            (open.status === 'completed' ||
              new Date(open.startsAt).getTime() <= now) && (
              <div className="mt-5">
                <h3 className="mb-2 text-sm font-semibold text-navy">
                  {open.type === 'theory'
                    ? 'Fremmøde'
                    : open.status === 'completed'
                      ? 'Evaluering'
                      : 'Fremmøde og evaluering'}
                </h3>
                <LessonActions lesson={open} onDone={lessons.reload} />
              </div>
            )}
          {open.status === 'scheduled' &&
            new Date(open.startsAt).getTime() > now &&
            open.participants.length === 0 && (
              <details className="mt-5 rounded-lg border border-line p-3">
                <summary className="cursor-pointer text-sm font-semibold text-navy">
                  Redigér tiden
                </summary>
                <div className="mt-3">
                  <EditLesson lesson={open} onSaved={lessons.reload} />
                </div>
              </details>
            )}
          {open.status === 'scheduled' &&
            new Date(open.startsAt).getTime() > now && (
              <div className="mt-6 flex justify-end">
                <Button variant="danger" onClick={() => void cancel(open)}>
                  Aflys lektionen
                </Button>
              </div>
            )}
        </Modal>
      )}
    </>
  );
}

export function NewSlotLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="rounded-full bg-cta px-5 py-2 text-sm font-semibold text-navy hover:bg-cta-dark"
    >
      + Opret ledige tider
    </Link>
  );
}
