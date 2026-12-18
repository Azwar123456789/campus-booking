'use client';

import type { CalendarLesson } from '@campus-booking/shared';
import Link from 'next/link';
import { PageHeader, useCurrentSession } from '../../components/portal-shell';
import { NewSlotLink } from '../../components/staff-calendar';
import { Card, Notice } from '../../components/ui';
import { useApi } from '../../lib/api';
import { dateTime, gearLabel, time, useNow } from '../../lib/format';
import { addDays, sameDay } from '../../lib/week';

/**
 * The instructor's start page: today's lessons, the next student and the coming week's bookings.
 * One request: the same calendar endpoint as the week view (own lessons, with participants).
 */
export default function InstructorOverview() {
  const session = useCurrentSession();
  const now = useNow();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const query = new URLSearchParams({
    from: today.toISOString(),
    to: addDays(today, 8).toISOString(),
  });
  const calendar = useApi<CalendarLesson[]>(
    `/lessons/calendar?${query.toString()}`,
  );
  const lessons = (calendar.data ?? []).filter((l) => l.status !== 'cancelled');
  const todays = lessons.filter((l) => sameDay(new Date(l.startsAt), today));
  const booked = (l: CalendarLesson) =>
    l.participants.filter((p) => p.status === 'booked');
  const upcoming = lessons.filter(
    (l) =>
      new Date(l.endsAt).getTime() > now &&
      l.status === 'scheduled' &&
      booked(l).length > 0,
  );
  const next = upcoming[0];
  const free = lessons.filter(
    (l) =>
      l.status === 'scheduled' &&
      new Date(l.startsAt).getTime() > now &&
      booked(l).length === 0,
  ).length;

  return (
    <>
      <PageHeader
        title={`Hej ${session.user.firstName}`}
        intro="Dit overblik for i dag og de næste 7 dage."
        actions={<NewSlotLink href="/korelaerer/opret" />}
      />
      <Notice kind="error">{calendar.error}</Notice>
      {!calendar.data && !calendar.error && (
        <p className="text-sm text-muted">Indlæser …</p>
      )}
      {calendar.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Lektioner i dag" value={todays.length} />
            <Stat label="Bookede de næste 7 dage" value={upcoming.length} />
            <Stat label="Ledige tider de næste 7 dage" value={free} />
          </div>
          <Card title="Næste elev">
            {next ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-navy">
                    {booked(next)
                      .map(
                        (p) => `${p.student.firstName} ${p.student.lastName}`,
                      )
                      .join(', ')}
                  </p>
                  <p className="text-sm capitalize text-muted">
                    {dateTime(next.startsAt)}
                    {next.location && ` · ${next.location}`}
                    {booked(next)[0]?.transmission &&
                      ` · ${gearLabel(booked(next)[0].transmission)}`}
                  </p>
                </div>
                {next.type === 'driving' && booked(next)[0] && (
                  <Link
                    href={`/korelaerer/elever/${booked(next)[0].student.id}`}
                    className="rounded-full border border-navy/20 px-4 py-1.5 text-sm font-semibold text-navy hover:bg-brand-light"
                  >
                    Se elevprofil
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">
                Ingen bookede lektioner de næste 7 dage.
              </p>
            )}
          </Card>
          <Card title="I dag">
            <LessonRows lessons={todays} timeOnly />
          </Card>
          <Card title="Kommende bookinger">
            <LessonRows lessons={upcoming} />
          </Card>
        </>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <p className="text-3xl font-bold text-navy">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

function LessonRows({
  lessons,
  timeOnly = false,
}: {
  lessons: CalendarLesson[];
  timeOnly?: boolean;
}) {
  if (lessons.length === 0)
    return <p className="text-sm text-muted">Ingen lektioner.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {lessons.map((l) => {
        // The calendar leaves out cancelled bookings already.
        const students = l.participants;
        return (
          <li
            key={l.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2"
          >
            <span className="capitalize">
              {timeOnly
                ? `${time(l.startsAt)}–${time(l.endsAt)}`
                : dateTime(l.startsAt)}
              <span className="text-muted">
                {' '}
                · {l.type === 'driving' ? 'Køretime' : 'Teori'}
              </span>
            </span>
            <span>
              {students.length === 0 ? (
                <span className="text-muted">Ledig</span>
              ) : l.type === 'driving' ? (
                <Link
                  className="text-brand underline"
                  href={`/korelaerer/elever/${students[0].student.id}`}
                >
                  {students[0].student.firstName} {students[0].student.lastName}
                </Link>
              ) : (
                `${students.length} deltagere`
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
