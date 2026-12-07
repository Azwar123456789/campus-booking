'use client';

import { useState } from 'react';
import { api, errorText } from '../lib/api';
import { byDay, dayLabel, gearLabel, time, useNow } from '../lib/format';
import type { LessonView } from '../lib/types';
import { useConfirm } from './confirm';
import { LessonActions } from './lesson-actions';
import { Button, Notice } from './ui';

const STATUS: Record<LessonView['status'], string> = {
  scheduled: 'Planlagt',
  completed: 'Gennemført',
  cancelled: 'Aflyst',
};

/** Calendar list grouped by day. `manage` shows completion, evaluation and cancellation. */
export function LessonList({
  lessons,
  manage,
  showInstructor = false,
  onChange,
}: {
  lessons: LessonView[];
  manage: boolean;
  showInstructor?: boolean;
  onChange: () => void;
}) {
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dialog, confirm] = useConfirm();

  async function cancel(l: LessonView) {
    const ok = await confirm({
      title: 'Aflys lektionen',
      confirmLabel: 'Aflys lektionen',
      danger: true,
      body: (
        <p>Bookede elever får deres booking aflyst. Det kan ikke fortrydes.</p>
      ),
    });
    if (!ok) return;
    try {
      await api(`/lessons/${l.id}/cancellation`, { method: 'POST' });
      onChange();
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (lessons.length === 0)
    return <p className="text-sm text-muted">Ingen lektioner i perioden.</p>;
  return (
    <div className="space-y-5">
      {dialog}
      <Notice kind="error">{error}</Notice>
      {byDay(lessons, (l) => l.startsAt).map(([day, list]) => (
        <div key={day}>
          <h3 className="mb-2 text-sm font-semibold capitalize text-muted">
            {dayLabel(list[0].startsAt)}
          </h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {list.map((l) => {
              const future = new Date(l.startsAt).getTime() > now;
              return (
                <li key={l.id} className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm">
                      <span className="font-medium">
                        {time(l.startsAt)}–{time(l.endsAt)}
                      </span>{' '}
                      {l.type === 'driving' ? 'Køretime' : 'Teori'}
                      {l.transmission && (
                        <span className="text-muted">
                          {' '}
                          · {gearLabel(l.transmission)}
                        </span>
                      )}
                      {showInstructor && (
                        <span className="text-muted">
                          {' '}
                          · {l.instructor.firstName} {l.instructor.lastName}
                        </span>
                      )}
                      <span className="text-muted">
                        {' '}
                        · {l.bookedCount}/{l.capacity} booket
                      </span>
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                          l.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-800'
                            : l.status === 'cancelled'
                              ? 'bg-red-50 text-red-800'
                              : 'bg-brand-light text-brand-dark'
                        }`}
                      >
                        {STATUS[l.status]}
                      </span>
                    </div>
                    {manage && l.status !== 'cancelled' && (
                      <div className="flex gap-2">
                        {(l.status === 'completed' || !future) && (
                          <Button
                            variant="secondary"
                            onClick={() => setOpen(open === l.id ? null : l.id)}
                          >
                            {l.status === 'completed' ? 'Evaluér' : 'Registrér'}
                          </Button>
                        )}
                        {l.status === 'scheduled' && future && (
                          <Button
                            variant="danger"
                            onClick={() => void cancel(l)}
                          >
                            Aflys
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  {open === l.id && (
                    <div className="mt-3">
                      <LessonActions lesson={l} onDone={onChange} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
