'use client';

import { dateTime, gearLabel } from '../lib/format';
import type { Evaluation, MyBooking } from '../lib/types';
import { lessonUnits } from '../lib/week';
import { Card, SCALE, Smiley } from './ui';

export interface SessionNumber {
  /** The nth completed driving lesson (køretime). */
  session: number;
  /** The 45-minute lessons it covered, e.g. 13–14. */
  firstLesson: number;
  lastLesson: number;
}

/** Numbers the student's completed driving bookings in time order: køretime 1, 2 … and lessons 1–2, 3–4 … */
export function numberSessions(
  bookings: MyBooking[],
): Map<string, SessionNumber> {
  const done = bookings
    .filter((b) => b.status === 'completed' && b.lesson.type === 'driving')
    .sort((a, b) => a.lesson.startsAt.localeCompare(b.lesson.startsAt));
  const numbers = new Map<string, SessionNumber>();
  let lessons = 0;
  done.forEach((b, i) => {
    const units = Math.max(1, lessonUnits(b.lesson.startsAt, b.lesson.endsAt));
    numbers.set(b.id, {
      session: i + 1,
      firstLesson: lessons + 1,
      lastLesson: lessons + units,
    });
    lessons += units;
  });
  return numbers;
}

const lessonRange = (n: SessionNumber) =>
  n.firstLesson === n.lastLesson
    ? `lektion ${n.firstLesson}`
    : `lektion ${n.firstLesson}–${n.lastLesson}`;

/** Development per area across the last evaluated driving lessons, oldest → newest, plus all comments. */
export function EvaluationHistory({
  evaluations,
  numbers,
  emptyText = 'Din kørelærer har endnu ikke evalueret nogen køretimer.',
}: {
  evaluations: Evaluation[] | undefined;
  numbers: Map<string, SessionNumber>;
  emptyText?: string;
}) {
  if (!evaluations) return <p className="text-sm text-muted">Indlæser …</p>;
  if (evaluations.length === 0)
    return (
      <Card>
        <p className="text-sm text-muted">{emptyText}</p>
      </Card>
    );
  const recent = evaluations.slice(0, 8).reverse();
  const areas = new Map<string, string>();
  for (const e of recent) for (const s of e.scores) areas.set(s.code, s.name);
  const withComments = evaluations.filter((e) => e.comment);

  return (
    <>
      <Card title="Udvikling pr. vurderingsområde">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-2 pr-4 font-medium">Område</th>
                {recent.map((e) => {
                  const n = numbers.get(e.bookingId);
                  return (
                    <th
                      key={e.bookingId}
                      className="px-1 py-2 text-center text-xs font-normal"
                    >
                      <span className="block font-semibold text-navy">
                        {n ? `Køretime ${n.session}` : 'Køretime'}
                      </span>
                      {new Date(e.startsAt).toLocaleDateString('da-DK', {
                        day: 'numeric',
                        month: 'short',
                      })}
                      {n && <span className="block">{lessonRange(n)}</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...areas.entries()].map(([code, name]) => (
                <tr key={code}>
                  <td className="py-2 pr-4">{name}</td>
                  {recent.map((e) => {
                    const s = e.scores.find((x) => x.code === code);
                    return (
                      <td key={e.bookingId} className="px-1 text-center">
                        {s ? <Smiley score={s.score} /> : '·'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {SCALE.map((s) => (
            <span key={s.score}>
              {s.emoji} {s.label}
            </span>
          ))}
        </p>
      </Card>
      <Card title="Kørelærerens kommentarer">
        {withComments.length === 0 ? (
          <p className="text-sm text-muted">Ingen kommentarer endnu.</p>
        ) : (
          <ul className="divide-y divide-line">
            {withComments.map((e) => {
              const n = numbers.get(e.bookingId);
              return (
                <li key={e.bookingId} className="py-3 text-sm">
                  <p className="text-xs text-muted">
                    <span className="capitalize">{dateTime(e.startsAt)}</span>
                    {n && ` · Køretime ${n.session} (${lessonRange(n)})`} ·{' '}
                    {e.instructor.firstName}
                    {e.transmission && ` · ${gearLabel(e.transmission)}`}
                  </p>
                  <p className="mt-1">“{e.comment}”</p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="text-xs text-muted">
        Smileys er kørelærerens faglige feedback. De er ikke en godkendelse af
        moduler i den officielle modulplan.
      </p>
    </>
  );
}
