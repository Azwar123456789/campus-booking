'use client';

import type { CalendarLesson } from '@campus-booking/shared';
import { type FormEvent, useState } from 'react';
import { api, errorText } from '../lib/api';
import { dateTime } from '../lib/format';
import { minutes as lengthOf } from '../lib/week';
import { useSuccess } from './success';
import { Button, Notice, input } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Changes the time, length, place or gear of a free future lesson (PATCH /lessons/:id). The API
 * refuses booked lessons (LESSON_HAS_BOOKINGS) and overlaps (INSTRUCTOR_OVERLAP).
 */
export function EditLesson({
  lesson,
  onSaved,
}: {
  lesson: CalendarLesson;
  onSaved: () => void;
}) {
  const success = useSuccess();
  const start = new Date(lesson.startsAt);
  const [date, setDate] = useState(localDate(start));
  const [time, setTime] = useState(localTime(start));
  const [length, setLength] = useState(
    lengthOf(lesson.startsAt, lesson.endsAt),
  );
  const [location, setLocation] = useState(lesson.location ?? '');
  const [gear, setGear] = useState(lesson.transmission ?? 'manual');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const startsAt = new Date(`${date}T${time}`);
    const endsAt = new Date(startsAt.getTime() + length * 60_000);
    setBusy(true);
    try {
      const saved = await api<{ startsAt: string }>(`/lessons/${lesson.id}`, {
        method: 'PATCH',
        body: {
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          location,
          ...(lesson.type === 'driving' ? { transmission: gear } : {}),
        },
      });
      setError(null);
      success({
        title: 'Tiden er ændret',
        text: <span className="capitalize">{dateTime(saved.startsAt)}</span>,
      });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const lengths = lesson.type === 'driving' ? [45, 90] : [90, 120, 180];
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm">
        <span className="block">Dato</span>
        <input
          className={input}
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block">Starttid</span>
        <input
          className={input}
          type="time"
          required
          step={900}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block">Varighed</span>
        <select
          className={input}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
        >
          {(lengths.includes(length) ? lengths : [length, ...lengths]).map(
            (m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ),
          )}
        </select>
      </label>
      {lesson.type === 'driving' && (
        <label className="space-y-1 text-sm">
          <span className="block">Gear</span>
          <select
            className={input}
            value={gear}
            onChange={(e) => setGear(e.target.value as typeof gear)}
          >
            <option value="manual">Manuelt</option>
            <option value="automatic">Automatisk</option>
            <option value="both">Begge (eleven vælger)</option>
          </select>
        </label>
      )}
      <label className="space-y-1 text-sm sm:col-span-2">
        <span className="block">Mødested</span>
        <input
          className={input}
          maxLength={200}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
      </label>
      {error && (
        <div className="sm:col-span-2">
          <Notice kind="error">{error}</Notice>
        </div>
      )}
      <div className="sm:col-span-2 flex justify-end">
        <Button disabled={busy}>Gem ændringer</Button>
      </div>
    </form>
  );
}
