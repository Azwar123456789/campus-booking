'use client';

import { type FormEvent, useState } from 'react';
import { api, errorText } from '../lib/api';
import type { Instructor } from '../lib/types';
import { Button, Notice, input } from './ui';

/**
 * Opens a bookable time. Instructors open driving slots in their own calendar; admins also create
 * theory classes with a capacity, for any instructor. The database refuses overlaps (EXCLUDE constraint).
 */
export function NewLesson({
  type,
  instructors,
  onCreated,
}: {
  type: 'driving' | 'theory';
  instructors?: Instructor[];
  onCreated: () => void;
}) {
  const [date, setDate] = useState('');
  const [start, setStart] = useState('08:00');
  // Ordinary driving lessons are 90 minutes (owner's decision); 45 minutes is for extra lessons.
  const [minutes, setMinutes] = useState(type === 'driving' ? 90 : 120);
  const [gear, setGear] = useState('manual');
  const [capacity, setCapacity] = useState(16);
  const [location, setLocation] = useState(
    type === 'theory' ? 'Teorilokalet, Campus Køreskole' : '',
  );
  const [instructorId, setInstructorId] = useState('');
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const startsAt = new Date(`${date}T${start}`); // the browser's time zone (Denmark)
    const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
    try {
      await api('/lessons', {
        method: 'POST',
        body: {
          type,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          capacity: type === 'driving' ? 1 : capacity,
          ...(type === 'driving' ? { transmission: gear } : {}),
          ...(location ? { location } : {}),
          ...(instructors ? { instructorId } : {}),
        },
      });
      setMessage({ kind: 'ok', text: 'Tiden er oprettet og kan nu bookes.' });
      onCreated();
    } catch (err) {
      setMessage({ kind: 'error', text: errorText(err) });
    }
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {instructors && (
        <label className="space-y-1 text-sm">
          <span className="block">Kørelærer</span>
          <select
            className={input}
            required
            value={instructorId}
            onChange={(e) => setInstructorId(e.target.value)}
          >
            <option value="">Vælg …</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.firstName} {i.lastName}
              </option>
            ))}
          </select>
        </label>
      )}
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
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block">Varighed</span>
        <select
          className={input}
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
        >
          {(type === 'driving' ? [90, 45] : [90, 120, 180]).map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
        </select>
      </label>
      {type === 'driving' ? (
        <label className="space-y-1 text-sm">
          <span className="block">Gear</span>
          <select
            className={input}
            value={gear}
            onChange={(e) => setGear(e.target.value)}
          >
            <option value="manual">Manuelt</option>
            <option value="automatic">Automatisk</option>
            <option value="both">Begge (eleven vælger)</option>
          </select>
        </label>
      ) : (
        <label className="space-y-1 text-sm">
          <span className="block">Pladser</span>
          <input
            className={input}
            type="number"
            min={1}
            max={40}
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
          />
        </label>
      )}
      <label className="space-y-1 text-sm">
        <span className="block">Mødested</span>
        <input
          className={input}
          maxLength={200}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
      </label>
      <div className="flex items-end">
        <Button className="w-full py-2">
          {type === 'driving' ? 'Opret ledig tid' : 'Opret teorihold'}
        </Button>
      </div>
      {type === 'driving' && (
        <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">
          Elever kan selv booke tider med start fra kl. 08.00 til og med 17.00.
          En tid med begge geartyper er én bil ad gangen: når eleven booker den
          ene, er tiden optaget for den anden.
        </p>
      )}
      {message && (
        <div className="sm:col-span-2 lg:col-span-3">
          <Notice kind={message.kind}>{message.text}</Notice>
        </div>
      )}
    </form>
  );
}
