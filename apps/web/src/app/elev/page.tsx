'use client';

import Link from 'next/link';
import { PageHeader, useCurrentSession } from '../../components/portal-shell';
import { Card, Notice, ProgressBar, Smiley } from '../../components/ui';
import { useApi } from '../../lib/api';
import { dateTime, gearLabel, useNow } from '../../lib/format';
import type {
  Evaluation,
  Instructor,
  MyBooking,
  Progress,
} from '../../lib/types';
import { lessonUnits, minutes } from '../../lib/week';

export default function StudentOverview() {
  const { user } = useCurrentSession();
  const now = useNow();
  const progress = useApi<Progress>(`/students/${user.id}/progress`);
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const evaluations = useApi<Evaluation[]>(`/students/${user.id}/evaluations`);
  const upcoming = (bookings.data ?? [])
    .filter(
      (b) =>
        b.status === 'booked' && new Date(b.lesson.startsAt).getTime() > now,
    )
    .sort((a, b) => a.lesson.startsAt.localeCompare(b.lesson.startsAt));
  const next = upcoming[0];
  const instructor =
    next && instructors.data?.find((i) => i.id === next.lesson.instructorId);
  const latest = evaluations.data?.[0];

  return (
    <>
      <PageHeader
        title={`Hej ${user.firstName}`}
        intro="Her er dit kørekortforløb lige nu."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl bg-navy p-6 text-white shadow-sm lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-cta">
            Næste aftale
          </p>
          {next ? (
            <>
              <p className="mt-2 font-display text-2xl capitalize">
                {dateTime(next.lesson.startsAt)}
              </p>
              <p className="mt-1 text-white/80">
                {next.lesson.type === 'driving'
                  ? `Køretime · ${minutes(next.lesson.startsAt, next.lesson.endsAt)} min (${lessonUnits(next.lesson.startsAt, next.lesson.endsAt)} lektioner)`
                  : 'Teori'}
                {instructor &&
                  ` · ${instructor.firstName} ${instructor.lastName}`}
                {next.transmission && ` · ${gearLabel(next.transmission)}`}
              </p>
              {next.lesson.location && (
                <p className="text-white/80">
                  Mødested: {next.lesson.location}
                </p>
              )}
              <p className="mt-3 text-sm text-white/70">
                Du har {upcoming.length} kommende{' '}
                {upcoming.length === 1 ? 'aftale' : 'aftaler'}.
              </p>
            </>
          ) : (
            <p className="mt-2 font-display text-2xl">
              Du har ingen kommende aftaler.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/elev/book"
              className="rounded-full bg-cta px-5 py-2 text-sm font-semibold text-navy hover:bg-cta-dark"
            >
              Book køretid
            </Link>
            <Link
              href="/elev/teori"
              className="rounded-full border border-white/40 px-5 py-2 text-sm font-semibold hover:bg-white/10"
            >
              Book teori
            </Link>
            <Link
              href="/elev/tider"
              className="rounded-full border border-white/40 px-5 py-2 text-sm font-semibold hover:bg-white/10"
            >
              Mine bookinger
            </Link>
          </div>
        </section>

        <Card title="Min progression">
          {progress.data ? (
            <div className="space-y-4">
              <ProgressBar
                label="Kørsel (lektioner à 45 min)"
                done={progress.data.driving.completed}
                goal={progress.data.driving.goal}
              />
              <ProgressBar
                label="Teori (gennemførte hold)"
                done={progress.data.theory.completed}
                goal={progress.data.theory.goal}
              />
              <p className="text-xs text-muted">
                En almindelig køretime er 90 minutter og tæller som 2 lektioner.{' '}
                {progress.data.noShows > 0 &&
                  `${progress.data.noShows} udeblivelser.`}
              </p>
            </div>
          ) : (
            <Notice kind="error">{progress.error}</Notice>
          )}
        </Card>
      </div>

      <Card
        title="Seneste evaluering"
        action={
          <Link
            href="/elev/udvikling"
            className="text-sm font-medium text-navy underline"
          >
            Se min udvikling
          </Link>
        }
      >
        {latest ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="capitalize text-muted">
              {dateTime(latest.startsAt)}
            </span>
            {latest.scores.map((s) => (
              <span key={s.areaId} className="flex items-center gap-1">
                <Smiley score={s.score} /> {s.name}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">
            Din kørelærer har endnu ikke evalueret en køretime.
          </p>
        )}
      </Card>
    </>
  );
}
