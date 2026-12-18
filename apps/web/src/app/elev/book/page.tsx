'use client';

import { isWithinStudentBookingHours } from '@campus-booking/shared';
import { useMemo, useState } from 'react';
import { useConfirm } from '../../../components/confirm';
import { PageHeader } from '../../../components/portal-shell';
import { useSuccess } from '../../../components/success';
import { Card, Notice, input } from '../../../components/ui';
import {
  Legend,
  WeekCalendar,
  WeekNav,
  type CalendarEvent,
} from '../../../components/week-calendar';
import { api, errorText, useApi } from '../../../lib/api';
import { dateTime, gearLabel, useNow } from '../../../lib/format';
import { preferredInstructor } from '../../../lib/session';
import type {
  Instructor,
  LessonView,
  MyBooking,
  Page,
} from '../../../lib/types';
import { addDays, lessonUnits, minutes, startOfWeek } from '../../../lib/week';

export default function BookDriving() {
  const now = useNow();
  const [week, setWeek] = useState(() => startOfWeek(new Date(now)));
  const instructors = useApi<Instructor[]>('/instructors');
  const mine = useApi<MyBooking[]>('/bookings');
  // Coming from "Book køretid" under an instructor on the website: that instructor is preselected.
  const preferred = useMemo(() => {
    const slug = typeof window === 'undefined' ? null : preferredInstructor();
    return instructors.data?.find((i) => i.bookingSlug === slug)?.id ?? '';
  }, [instructors.data]);
  const [chosen, setChosen] = useState<string | null>(null);
  const instructorId = chosen ?? preferred;
  const [gear, setGear] = useState<'manual' | 'automatic'>('manual');
  const success = useSuccess();
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [dialog, confirm] = useConfirm();

  const query = new URLSearchParams({
    type: 'driving',
    onlyAvailable: 'true',
    transmission: gear,
    from: week.toISOString(),
    to: addDays(week, 7).toISOString(),
    limit: '100',
    ...(instructorId ? { instructorId } : {}),
  });
  const slots = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  // Students book start times from 08:00 to 17:00 only (the API checks it too).
  const bookable = (slots.data?.items ?? []).filter((l) =>
    isWithinStudentBookingHours(new Date(l.startsAt)),
  );
  const myInWeek = (mine.data ?? []).filter(
    (b) =>
      b.status === 'booked' &&
      new Date(b.lesson.startsAt) >= week &&
      new Date(b.lesson.startsAt) < addDays(week, 7),
  );
  const events: CalendarEvent[] = [
    ...bookable.map((l) => ({
      id: l.id,
      start: l.startsAt,
      end: l.endsAt,
      kind: 'free' as const,
      title: `${minutes(l.startsAt, l.endsAt)} min`,
      subtitle: `${l.instructor.firstName} · ${gearLabel(l.transmission)}`,
    })),
    ...myInWeek.map((b) => ({
      id: `mine:${b.id}`,
      start: b.lesson.startsAt,
      end: b.lesson.endsAt,
      kind: 'mine' as const,
      title: b.lesson.type === 'driving' ? 'Din køretime' : 'Dit teorihold',
      subtitle: gearLabel(b.transmission),
    })),
  ];

  async function select(id: string) {
    if (id.startsWith('mine:')) {
      setMessage({
        kind: 'ok',
        text: 'Det er din egen booking. Du kan afbestille den under Mine bookinger.',
      });
      return;
    }
    const lesson = bookable.find((l) => l.id === id);
    if (!lesson) return;
    const ok = await confirm({
      title: 'Bekræft booking',
      confirmLabel: 'Book tiden',
      body: (
        <>
          <p className="font-medium capitalize">{dateTime(lesson.startsAt)}</p>
          <ul className="space-y-1 text-muted">
            <li>
              Varighed: {minutes(lesson.startsAt, lesson.endsAt)} min ={' '}
              {lessonUnits(lesson.startsAt, lesson.endsAt)} lektioner à 45 min
            </li>
            <li>
              Kørelærer: {lesson.instructor.firstName}{' '}
              {lesson.instructor.lastName}
            </li>
            <li>Gear: {gearLabel(gear)}</li>
            {lesson.location && <li>Mødested: {lesson.location}</li>}
          </ul>
          <p>Du kan afbestille gratis indtil 24 timer før.</p>
        </>
      ),
    });
    if (!ok) return;
    try {
      // The chosen gear type is sent along: a slot offering both needs it, and it is stored on the booking.
      await api(`/lessons/${lesson.id}/bookings`, {
        method: 'POST',
        body: { transmission: gear },
      });
      setMessage(null);
      success({
        title: 'Tiden er booket',
        text: (
          <span className="capitalize">
            {dateTime(lesson.startsAt)} med {lesson.instructor.firstName}
          </span>
        ),
      });
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
    slots.reload();
    mine.reload();
  }

  return (
    <>
      {dialog}
      <PageHeader
        title="Book køretid"
        intro="Vælg kørelærer og gear, og klik på en ledig tid."
      />
      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1 text-sm">
            <span className="block font-medium">Kørelærer</span>
            <select
              className={input}
              value={instructorId}
              onChange={(e) => setChosen(e.target.value)}
            >
              <option value="">Alle kørelærere</option>
              {(instructors.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.firstName} {i.lastName}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="text-sm">
            <legend className="mb-1 font-medium">Gear</legend>
            <div className="inline-flex rounded-full border border-line p-0.5">
              {(['manual', 'automatic'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={gear === g}
                  onClick={() => setGear(g)}
                  className={`rounded-full px-4 py-1.5 ${gear === g ? 'bg-navy text-white' : 'text-navy'}`}
                >
                  {g === 'manual' ? 'Manuelt' : 'Automatisk'}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="ml-auto">
            <WeekNav week={week} onChange={setWeek} />
          </div>
        </div>
      </Card>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {slots.error && <Notice kind="error">{slots.error}</Notice>}
      <Legend kinds={['free', 'mine']} />
      <WeekCalendar
        week={week}
        events={events}
        onSelect={(id) => void select(id)}
        today={now}
      />
      {slots.data && bookable.length === 0 && (
        <p className="text-sm text-muted">
          Ingen ledige tider i denne uge med dette valg. Prøv næste uge eller en
          anden kørelærer.
        </p>
      )}
    </>
  );
}
