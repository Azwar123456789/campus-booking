'use client';

import type {
  Evaluation,
  LessonView,
  MyBooking,
  Page,
  Progress,
  StudentLesson,
  StudentProfile,
} from '@campus-booking/shared';
import Link from 'next/link';
import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { dateTime, gearLabel, useNow } from '../lib/format';
import { lessonUnits } from '../lib/week';
import { useConfirm } from './confirm';
import { EvaluationHistory, numberSessions } from './evaluations';
import { useSuccess } from './success';
import { Button, Card, Notice, ProgressBar, input } from './ui';

const BOOKING_STATUS: Record<string, string> = {
  booked: 'Booket',
  completed: 'Gennemført',
  no_show: 'Udeblevet',
  cancelled: 'Afbestilt',
};

/**
 * One student for instructors and admins (GET /students/:id/profile + progress + evaluations). Read
 * from the same tables the student's own pages use, so what the instructor sees is what the student sees.
 * `createHref` links to "create a lesson for this student"; `ownSlotsOnly` lists the instructor's
 * own free slots for direct booking (admins see every instructor's).
 */
export function StudentProfileView({
  studentId,
  createHref,
  ownSlotsOnly,
  myId,
}: {
  studentId: string;
  createHref?: string;
  ownSlotsOnly: boolean;
  myId: string;
}) {
  const profile = useApi<StudentProfile>(`/students/${studentId}/profile`);
  const progress = useApi<Progress>(`/students/${studentId}/progress`);
  const evaluations = useApi<Evaluation[]>(
    `/students/${studentId}/evaluations`,
  );
  const now = useNow();

  if (profile.error) return <Notice kind="error">{profile.error}</Notice>;
  if (!profile.data) return <p className="text-sm text-muted">Indlæser …</p>;
  const p = profile.data;
  const reload = () => {
    profile.reload();
    progress.reload();
  };

  const isFuture = (l: StudentLesson) => new Date(l.startsAt).getTime() > now;
  const upcoming = p.lessons
    .filter((l) => l.bookingStatus === 'booked' && isFuture(l))
    .reverse();
  const done = p.lessons.filter(
    (l) =>
      l.bookingStatus === 'completed' ||
      l.bookingStatus === 'no_show' ||
      (l.bookingStatus === 'booked' && !isFuture(l)),
  );
  const cancelled = p.lessons.filter((l) => l.bookingStatus === 'cancelled');
  const notes = p.lessons.filter((l) => l.instructorNote);
  // numberSessions only reads id, status and the lesson's type and times.
  const numbers = numberSessions(
    p.lessons.map((l) => ({
      id: l.bookingId,
      status: l.bookingStatus,
      lesson: { type: l.type, startsAt: l.startsAt, endsAt: l.endsAt },
    })) as unknown as MyBooking[],
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Kontakt og forløb">
          <dl className="grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
            <dt className="text-muted">Navn</dt>
            <dd className="font-medium">
              {p.firstName} {p.lastName}
              {!p.isActive && (
                <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs text-muted">
                  Stoppet
                </span>
              )}
            </dd>
            <dt className="text-muted">E-mail</dt>
            <dd>
              <a className="text-brand underline" href={`mailto:${p.email}`}>
                {p.email}
              </a>
            </dd>
            <dt className="text-muted">Telefon</dt>
            <dd>
              {p.phone ? (
                <a className="text-brand underline" href={`tel:${p.phone}`}>
                  {p.phone}
                </a>
              ) : (
                '–'
              )}
            </dd>
            <dt className="text-muted">Kategori</dt>
            <dd>{p.licenseCategory ?? '–'}</dd>
            <dt className="text-muted">Startdato</dt>
            <dd>
              {p.startDate
                ? new Date(p.startDate).toLocaleDateString('da-DK')
                : '–'}
            </dd>
          </dl>
        </Card>
        <Card title="Fremskridt">
          {progress.data ? (
            <div className="space-y-4">
              <ProgressBar
                label="Køretimer (lektioner à 45 min)"
                done={progress.data.driving.completed}
                goal={progress.data.driving.goal}
              />
              <ProgressBar
                label="Teori (gennemførte hold)"
                done={progress.data.theory.completed}
                goal={progress.data.theory.goal}
              />
              <p className="text-sm text-muted">
                {progress.data.upcoming} kommende · {progress.data.noShows}{' '}
                udeblivelser
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted">
              {progress.error ?? 'Indlæser …'}
            </p>
          )}
        </Card>
      </div>

      {p.isActive && (
        <DirectBooking
          studentId={p.id}
          name={p.firstName}
          ownSlotsOnly={ownSlotsOnly}
          myId={myId}
          createHref={createHref}
          onBooked={reload}
        />
      )}

      <Card title={`Kommende (${upcoming.length})`}>
        <LessonTable lessons={upcoming} numbers={numbers} />
      </Card>
      <Card title={`Gennemførte og udeblevne (${done.length})`}>
        <LessonTable lessons={done} numbers={numbers} />
      </Card>
      <Card title={`Afbestilte og aflyste (${cancelled.length})`}>
        <LessonTable lessons={cancelled} numbers={numbers} />
      </Card>
      <Card title="Kørelærernes noter">
        {notes.length === 0 ? (
          <p className="text-sm text-muted">Ingen noter endnu.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {notes.map((l) => (
              <li key={l.bookingId} className="py-2">
                <p className="text-xs text-muted">
                  <span className="capitalize">{dateTime(l.startsAt)}</span> ·{' '}
                  {l.instructor.firstName}
                </p>
                <p className="mt-0.5">“{l.instructorNote}”</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <h2 className="text-lg font-semibold text-navy">
        Evalueringer og smileys
      </h2>
      <EvaluationHistory
        evaluations={evaluations.data}
        numbers={numbers}
        emptyText="Eleven har endnu ingen evaluerede køretimer."
      />
      {p.lessons.length === 100 && (
        <p className="text-xs text-muted">Viser de seneste 100 lektioner.</p>
      )}
    </div>
  );
}

function LessonTable({
  lessons,
  numbers,
}: {
  lessons: StudentLesson[];
  numbers: ReturnType<typeof numberSessions>;
}) {
  if (lessons.length === 0) return <p className="text-sm text-muted">Ingen.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-sm">
        <thead className="text-left text-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Tid</th>
            <th className="py-2 pr-3 font-medium">Type</th>
            <th className="py-2 pr-3 font-medium">Kørelærer</th>
            <th className="py-2 pr-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {lessons.map((l) => {
            const n = numbers.get(l.bookingId);
            return (
              <tr key={l.bookingId}>
                <td className="py-2 pr-3 capitalize">{dateTime(l.startsAt)}</td>
                <td className="py-2 pr-3">
                  {l.type === 'driving'
                    ? `Køretime${n ? ` ${n.session}` : ''} · ${lessonUnits(l.startsAt, l.endsAt)} lekt.`
                    : 'Teori'}
                  {l.transmission && (
                    <span className="text-muted">
                      {' '}
                      · {gearLabel(l.transmission)}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3">
                  {l.instructor.firstName} {l.instructor.lastName}
                </td>
                <td className="py-2 pr-3">
                  {l.lessonStatus === 'cancelled'
                    ? 'Aflyst af skolen'
                    : BOOKING_STATUS[l.bookingStatus]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Free driving slots in the next 14 days, booked for the student through the normal booking rules. */
function DirectBooking({
  studentId,
  name,
  ownSlotsOnly,
  myId,
  createHref,
  onBooked,
}: {
  studentId: string;
  name: string;
  ownSlotsOnly: boolean;
  myId: string;
  createHref?: string;
  onBooked: () => void;
}) {
  const success = useSuccess();
  const [dialog, confirm] = useConfirm();
  const [gear, setGear] = useState<'manual' | 'automatic'>('manual');
  const [error, setError] = useState<string | null>(null);
  const query = new URLSearchParams({
    type: 'driving',
    onlyAvailable: 'true',
    status: 'scheduled',
    limit: '20',
    ...(ownSlotsOnly ? { instructorId: myId } : {}),
  });
  const slots = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  const now = useNow();
  const future = (slots.data?.items ?? []).filter(
    (l) => new Date(l.startsAt).getTime() > now,
  );

  async function book(l: LessonView) {
    const chosen = l.transmission === 'both' ? gear : undefined;
    const ok = await confirm({
      title: `Book til ${name}`,
      confirmLabel: 'Book tiden',
      body: (
        <>
          <p className="font-medium capitalize">{dateTime(l.startsAt)}</p>
          <p className="text-muted">
            {l.instructor.firstName} {l.instructor.lastName} ·{' '}
            {gearLabel(chosen ?? l.transmission)}
          </p>
        </>
      ),
    });
    if (!ok) return;
    try {
      await api(`/lessons/${l.id}/bookings`, {
        method: 'POST',
        body: { studentId, ...(chosen ? { transmission: chosen } : {}) },
      });
      setError(null);
      success({
        title: 'Tiden er booket',
        text: (
          <>
            <span className="capitalize">{dateTime(l.startsAt)}</span> er booket
            til {name}.
          </>
        ),
      });
      slots.reload();
      onBooked();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <Card
      title="Book en tid til eleven"
      action={
        createHref && (
          <Link
            href={createHref}
            className="rounded-full bg-cta px-4 py-1.5 text-sm font-semibold text-navy hover:bg-cta-dark"
          >
            + Ny tid til eleven
          </Link>
        )
      }
    >
      {dialog}
      <Notice kind="error">{error ?? slots.error}</Notice>
      <label className="mb-3 flex items-center gap-2 text-sm">
        Gear ved tider med begge:
        <select
          className={`${input} w-auto`}
          value={gear}
          onChange={(e) => setGear(e.target.value as typeof gear)}
        >
          <option value="manual">Manuelt</option>
          <option value="automatic">Automatisk</option>
        </select>
      </label>
      {!slots.data ? (
        <p className="text-sm text-muted">Indlæser …</p>
      ) : future.length === 0 ? (
        <p className="text-sm text-muted">
          Ingen ledige køretider de næste 14 dage.
        </p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {future.map((l) => (
            <li
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span>
                <span className="font-medium capitalize">
                  {dateTime(l.startsAt)}
                </span>
                <span className="block text-xs text-muted">
                  {l.instructor.firstName} · {gearLabel(l.transmission)}
                  {l.location && ` · ${l.location}`}
                </span>
              </span>
              <Button variant="secondary" onClick={() => void book(l)}>
                Book til {name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
