'use client';

import { useMemo, useState } from 'react';
import { EvaluationHistory } from '../../components/evaluations';
import {
  Button,
  Card,
  Notice,
  ProgressBar,
  Shell,
  input,
} from '../../components/ui';
import { api, errorText, useApi } from '../../lib/api';
import {
  byDay,
  DAY,
  dateTime,
  dayLabel,
  gearLabel,
  iso,
  time,
  useNow,
} from '../../lib/format';
import { isWithinStudentBookingHours } from '@campus-booking/shared';
import { preferredInstructor, type Session } from '../../lib/session';
import type {
  Evaluation,
  Instructor,
  LessonView,
  MyBooking,
  Page,
  Progress,
} from '../../lib/types';

export default function StudentPage() {
  return (
    <Shell roles={['student']} title="Mit kørekort">
      {(session) => <Dashboard session={session} />}
    </Shell>
  );
}

function Dashboard({ session }: { session: Session }) {
  const id = session.user.id;
  const progress = useApi<Progress>(`/students/${id}/progress`);
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const evaluations = useApi<Evaluation[]>(`/students/${id}/evaluations`);
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const refresh = () => {
    progress.reload();
    bookings.reload();
  };
  const nameOf = (instructorId: string) => {
    const i = instructors.data?.find((x) => x.id === instructorId);
    return i ? `${i.firstName} ${i.lastName}` : '';
  };

  return (
    <div className="space-y-6">
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Mit forløb">
          {progress.data ? (
            <div className="space-y-4">
              <ProgressBar
                label="Køretimer"
                done={progress.data.driving.completed}
                goal={progress.data.driving.goal}
              />
              <ProgressBar
                label="Teorilektioner"
                done={progress.data.theory.completed}
                goal={progress.data.theory.goal}
              />
              <p className="text-sm text-muted">
                {progress.data.upcoming} kommende · {progress.data.noShows}{' '}
                udeblivelser
              </p>
            </div>
          ) : (
            <Notice kind="error">{progress.error}</Notice>
          )}
        </Card>
        <div className="lg:col-span-2">
          <Upcoming
            bookings={bookings.data}
            nameOf={nameOf}
            onChange={refresh}
            setMessage={setMessage}
          />
        </div>
      </div>
      <BookDriving
        instructors={instructors.data ?? []}
        onBooked={refresh}
        setMessage={setMessage}
      />
      <BookTheory onBooked={refresh} setMessage={setMessage} />
      <Card title="Min udvikling">
        <EvaluationHistory evaluations={evaluations.data} />
      </Card>
    </div>
  );
}

type SetMessage = (m: { kind: 'ok' | 'error'; text: string } | null) => void;

function Upcoming({
  bookings,
  nameOf,
  onChange,
  setMessage,
}: {
  bookings: MyBooking[] | undefined;
  nameOf: (id: string) => string;
  onChange: () => void;
  setMessage: SetMessage;
}) {
  const now = useNow();
  const upcoming = (bookings ?? []).filter(
    (b) => b.status === 'booked' && new Date(b.lesson.startsAt).getTime() > now,
  );
  async function cancel(b: MyBooking) {
    if (!confirm(`Afbestil ${dateTime(b.lesson.startsAt)}?`)) return;
    try {
      await api(`/bookings/${b.id}/cancellation`, { method: 'POST' });
      setMessage({ kind: 'ok', text: 'Bookingen er afbestilt.' });
      onChange();
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
  }
  return (
    <Card title="Kommende lektioner">
      {upcoming.length === 0 ? (
        <p className="text-sm text-muted">Du har ingen kommende lektioner.</p>
      ) : (
        <ul className="divide-y divide-line">
          {upcoming.map((b) => (
            <li
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div>
                <p className="font-medium">
                  {b.lesson.type === 'driving' ? 'Køretime' : 'Teori'} ·{' '}
                  {dateTime(b.lesson.startsAt)}
                </p>
                <p className="text-sm text-muted">
                  {[
                    nameOf(b.lesson.instructorId),
                    gearLabel(b.transmission),
                    b.lesson.location,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Button variant="danger" onClick={() => void cancel(b)}>
                Afbestil
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function BookDriving({
  instructors,
  onBooked,
  setMessage,
}: {
  instructors: Instructor[];
  onBooked: () => void;
  setMessage: SetMessage;
}) {
  // Coming from "Book køretid" under an instructor on the website: that instructor is preselected.
  const preferred = useMemo(() => {
    const slug = typeof window === 'undefined' ? null : preferredInstructor();
    return instructors.find((i) => i.bookingSlug === slug)?.id ?? '';
  }, [instructors]);
  const [chosen, setChosen] = useState<string | null>(null);
  const instructorId = chosen ?? preferred;
  const [gear, setGear] = useState<'manual' | 'automatic'>('manual');
  // Fixed when the page opens; a new time on every render would refetch in a loop.
  const [period] = useState(() => ({
    from: iso(60 * 60 * 1000),
    to: iso(28 * DAY),
  }));
  const query = new URLSearchParams({
    type: 'driving',
    onlyAvailable: 'true',
    transmission: gear,
    ...period,
    limit: '100',
    ...(instructorId ? { instructorId } : {}),
  });
  const slots = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  // Students book only start times from 08:00 to 17:00 (the API enforces it too); instructors may
  // open other times for bookings they make themselves.
  const bookable = (slots.data?.items ?? []).filter((l) =>
    isWithinStudentBookingHours(new Date(l.startsAt)),
  );

  async function book(lesson: LessonView) {
    try {
      await api(`/lessons/${lesson.id}/bookings`, { method: 'POST' });
      setMessage({
        kind: 'ok',
        text: `Booket: ${dateTime(lesson.startsAt)} med ${lesson.instructor.firstName}.`,
      });
      slots.reload();
      onBooked();
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
      slots.reload();
    }
  }

  return (
    <Card title="Book køretime">
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-sm">
          <span className="block">Kørelærer</span>
          <select
            className={input}
            value={instructorId}
            onChange={(e) => setChosen(e.target.value)}
          >
            <option value="">Alle kørelærere</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.firstName} {i.lastName}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="text-sm">
          <legend className="mb-1">Gear</legend>
          <div className="inline-flex rounded-md border border-line p-0.5">
            {(['manual', 'automatic'] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={gear === g}
                onClick={() => setGear(g)}
                className={`rounded px-3 py-1.5 ${gear === g ? 'bg-brand text-white' : ''}`}
              >
                {g === 'manual' ? 'Manuelt' : 'Automatisk'}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {slots.error && <Notice kind="error">{slots.error}</Notice>}
      {slots.data && bookable.length === 0 && (
        <p className="text-sm text-muted">
          Ingen ledige tider de næste fire uger med dette valg.
        </p>
      )}
      <div className="space-y-4">
        {byDay(bookable, (l) => l.startsAt).map(([day, lessons]) => (
          <div key={day}>
            <h3 className="mb-2 text-sm font-semibold capitalize text-muted">
              {dayLabel(lessons[0].startsAt)}
            </h3>
            <div className="flex flex-wrap gap-2">
              {lessons.map((l) => (
                <button
                  key={l.id}
                  onClick={() => void book(l)}
                  className="rounded-lg border border-line px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-light"
                >
                  <span className="block font-medium">
                    {time(l.startsAt)}–{time(l.endsAt)}
                  </span>
                  <span className="block text-xs text-muted">
                    {l.instructor.firstName} {l.instructor.lastName}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function BookTheory({
  onBooked,
  setMessage,
}: {
  onBooked: () => void;
  setMessage: SetMessage;
}) {
  const [period] = useState(() => ({
    from: iso(60 * 60 * 1000),
    to: iso(28 * DAY),
  }));
  const query = new URLSearchParams({
    type: 'theory',
    onlyAvailable: 'true',
    ...period,
    limit: '20',
  });
  const classes = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  async function book(lesson: LessonView) {
    try {
      await api(`/lessons/${lesson.id}/bookings`, { method: 'POST' });
      setMessage({
        kind: 'ok',
        text: `Tilmeldt teori ${dateTime(lesson.startsAt)}.`,
      });
      classes.reload();
      onBooked();
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
  }
  return (
    <Card title="Teorihold">
      <ul className="divide-y divide-line">
        {(classes.data?.items ?? []).map((l) => (
          <li
            key={l.id}
            className="flex items-center justify-between gap-2 py-2 text-sm"
          >
            <span>
              <span className="font-medium capitalize">
                {dateTime(l.startsAt)}
              </span>
              <span className="text-muted">
                {' '}
                · {l.seatsLeft} ledige pladser
              </span>
            </span>
            <Button variant="secondary" onClick={() => void book(l)}>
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
  );
}
