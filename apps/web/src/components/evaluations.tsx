'use client';

import { dayLabel, gearLabel } from '../lib/format';
import type { Evaluation } from '../lib/types';
import { SCALE, Smiley } from './ui';

/** The student's development: one row per area, one column per evaluated lesson (oldest → newest). */
export function EvaluationHistory({
  evaluations,
}: {
  evaluations: Evaluation[] | undefined;
}) {
  if (!evaluations) return <p className="text-sm text-muted">Indlæser …</p>;
  if (evaluations.length === 0)
    return (
      <p className="text-sm text-muted">
        Din kørelærer har endnu ikke evalueret nogen køretimer.
      </p>
    );
  const recent = evaluations.slice(0, 8).reverse();
  const areas = new Map<string, string>();
  for (const e of recent) for (const s of e.scores) areas.set(s.code, s.name);
  const latest = evaluations[0];
  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 pr-4 font-medium">Område</th>
              {recent.map((e) => (
                <th
                  key={e.bookingId}
                  className="px-1 py-2 text-center font-normal"
                >
                  {new Date(e.startsAt).toLocaleDateString('da-DK', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </th>
              ))}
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
      <div className="rounded-lg bg-surface p-4 text-sm">
        <p className="font-medium capitalize">
          Seneste køretime: {dayLabel(latest.startsAt)} med{' '}
          {latest.instructor.firstName}{' '}
          {latest.transmission && (
            <span className="text-muted">
              ({gearLabel(latest.transmission)})
            </span>
          )}
        </p>
        {latest.comment && <p className="mt-1">“{latest.comment}”</p>}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {SCALE.map((s) => (
          <span key={s.score}>
            {s.emoji} {s.label}
          </span>
        ))}
      </p>
      <p className="text-xs text-muted">
        Smileys er kørelærerens faglige feedback. De er ikke en godkendelse af
        moduler i den officielle modulplan.
      </p>
    </div>
  );
}
