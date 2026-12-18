'use client';

import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { useNow } from '../lib/format';
import type { Area, LessonView, Participant } from '../lib/types';
import { useSuccess } from './success';
import { Button, Notice, SmileyPicker, input } from './ui';

/** Completion (attendance) and smiley evaluation of one lesson, for its instructor or an admin. */
export function LessonActions({
  lesson,
  onDone,
}: {
  lesson: LessonView;
  onDone: () => void;
}) {
  const participants = useApi<Participant[]>(
    `/lessons/${lesson.id}/participants`,
  );
  const areas = useApi<Area[]>('/evaluation-areas');
  const now = useNow();
  const [noShow, setNoShow] = useState<string[]>([]);
  const success = useSuccess();
  const [error, setError] = useState<string | null>(null);
  const started = new Date(lesson.startsAt).getTime() <= now;
  const active = (participants.data ?? []).filter((p) => p.status === 'booked');
  const completed = (participants.data ?? []).filter(
    (p) => p.status === 'completed',
  );

  async function complete() {
    try {
      await api(`/lessons/${lesson.id}/completion`, {
        method: 'POST',
        body: { noShowStudentIds: noShow },
      });
      success({
        title: 'Lektionen er registreret',
        text:
          noShow.length > 0
            ? `Gennemført. ${noShow.length} elev(er) registreret som udeblevet.`
            : 'Gennemført. Du kan nu evaluere eleven.',
      });
      onDone();
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (participants.error)
    return <Notice kind="error">{participants.error}</Notice>;
  if (!participants.data)
    return <p className="text-sm text-muted">Indlæser …</p>;
  return (
    <div className="space-y-4 rounded-lg bg-surface p-4">
      <Notice kind="error">{error}</Notice>
      {lesson.status === 'scheduled' && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Fremmøde</p>
          {active.length === 0 && (
            <p className="text-sm text-muted">Ingen elever booket.</p>
          )}
          {active.map((p) => (
            <label
              key={p.bookingId}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={noShow.includes(p.student.id)}
                onChange={(e) =>
                  setNoShow((list) =>
                    e.target.checked
                      ? [...list, p.student.id]
                      : list.filter((x) => x !== p.student.id),
                  )
                }
              />
              {p.student.firstName} {p.student.lastName}{' '}
              <span className="text-muted">udeblev</span>
            </label>
          ))}
          <Button
            disabled={!started || active.length === 0}
            onClick={() => void complete()}
          >
            Registrér gennemført
          </Button>
          {!started && (
            <p className="text-xs text-muted">
              Kan registreres, når lektionen er startet.
            </p>
          )}
        </div>
      )}
      {lesson.type === 'driving' &&
        completed.map((p) => (
          <EvaluationForm
            key={p.bookingId}
            participant={p}
            areas={areas.data ?? []}
            onSaved={onDone}
          />
        ))}
    </div>
  );
}

function EvaluationForm({
  participant,
  areas,
  onSaved,
}: {
  participant: Participant;
  areas: Area[];
  onSaved: () => void;
}) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comment, setComment] = useState(participant.instructorNote ?? '');
  const success = useSuccess();
  const [state, setState] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const complete = areas.every((a) => scores[a.id]);

  async function save() {
    try {
      await api(`/bookings/${participant.bookingId}/evaluation`, {
        method: 'PUT',
        body: {
          scores: areas.map((a) => ({ areaId: a.id, score: scores[a.id] })),
          comment: comment || undefined,
        },
      });
      setState(null);
      success({
        title: 'Evalueringen er gemt',
        text: 'Eleven kan nu se evalueringen og din kommentar.',
      });
      onSaved();
    } catch (e) {
      setState({ kind: 'error', text: errorText(e) });
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-line bg-white p-4">
      <p className="font-medium">
        Evaluering: {participant.student.firstName}{' '}
        {participant.student.lastName}
      </p>
      {areas.map((a) => (
        <div
          key={a.id}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-sm">{a.name}</span>
          <SmileyPicker
            name={a.name}
            value={scores[a.id]}
            onChange={(s) => setScores((x) => ({ ...x, [a.id]: s }))}
          />
        </div>
      ))}
      <textarea
        className={input}
        rows={2}
        maxLength={1000}
        placeholder="Kommentar til eleven (valgfri)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {state && <Notice kind={state.kind}>{state.text}</Notice>}
      <Button disabled={!complete} onClick={() => void save()}>
        Gem evaluering
      </Button>
    </div>
  );
}
