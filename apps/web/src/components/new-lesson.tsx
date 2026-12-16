'use client';

import type { CreatedLesson } from '@campus-booking/shared';
import { type FormEvent, useState } from 'react';
import { api, errorText } from '../lib/api';
import { dateTime } from '../lib/format';
import type { Instructor } from '../lib/types';
import { type PickedStudent, StudentPicker } from './student-picker';
import { useSuccess } from './success';
import { Button, Notice, input } from './ui';

/**
 * Opens a bookable time. Instructors open driving slots in their own calendar; admins also create
 * theory classes with a capacity, for any instructor. The database refuses overlaps (EXCLUDE constraint).
 * For driving lessons the instructor can book the time directly for a student, or repeat it weekly;
 * the API does each in one transaction (all or nothing).
 */
export function NewLesson({
  type,
  instructors,
  onCreated,
  initialStudent = null,
}: {
  type: 'driving' | 'theory';
  instructors?: Instructor[];
  onCreated: () => void;
  initialStudent?: PickedStudent | null;
}) {
  const success = useSuccess();
  const [student, setStudent] = useState<PickedStudent | null>(initialStudent);
  const [repeatWeeks, setRepeatWeeks] = useState(0);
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A booked lesson is in one specific car: "both" is only for free slots the student chooses from.
  const bookFor = type === 'driving' ? student : null;
  const gearValue = bookFor && gear === 'both' ? 'manual' : gear;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const startsAt = new Date(`${date}T${start}`); // the browser's time zone (Denmark)
    const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
    setBusy(true);
    try {
      const created = await api<CreatedLesson>('/lessons', {
        method: 'POST',
        body: {
          type,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          capacity: type === 'driving' ? 1 : capacity,
          ...(type === 'driving' ? { transmission: gearValue } : {}),
          ...(location ? { location } : {}),
          ...(instructors ? { instructorId } : {}),
          ...(bookFor ? { studentId: bookFor.id } : {}),
          ...(!bookFor && repeatWeeks > 0 ? { repeatWeeks } : {}),
        },
      });
      setError(null);
      success(
        created.bookedFor
          ? {
              title: 'Tiden er oprettet og booket',
              text: (
                <>
                  <span className="capitalize">
                    {dateTime(created.startsAt)}
                  </span>{' '}
                  er booket til {created.bookedFor.firstName}{' '}
                  {created.bookedFor.lastName}.
                </>
              ),
            }
          : {
              title:
                created.createdCount > 1
                  ? `${created.createdCount} tider er oprettet`
                  : 'Tiden er oprettet',
              text:
                created.createdCount > 1
                  ? 'Samme ugedag og tidspunkt i de følgende uger. Eleverne kan nu booke dem.'
                  : 'Eleverne kan nu booke den.',
            },
      );
      onCreated();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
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
            value={gearValue}
            onChange={(e) => setGear(e.target.value)}
          >
            <option value="manual">Manuelt</option>
            <option value="automatic">Automatisk</option>
            {!bookFor && <option value="both">Begge (eleven vælger)</option>}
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
      {type === 'driving' && !instructors && (
        <>
          <div className="space-y-1 text-sm sm:col-span-2">
            <span className="block">Book direkte til en elev (valgfrit)</span>
            <StudentPicker value={student} onChange={setStudent} />
          </div>
          <label className="space-y-1 text-sm">
            <span className="block">Gentag</span>
            <select
              className={input}
              value={bookFor ? 0 : repeatWeeks}
              disabled={!!bookFor}
              onChange={(e) => setRepeatWeeks(Number(e.target.value))}
            >
              <option value={0}>Kun denne gang</option>
              {[1, 2, 3, 4, 6, 8, 12].map((w) => (
                <option key={w} value={w}>
                  Også de næste {w} uger
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <div className="flex items-end">
        <Button className="w-full py-2" disabled={busy}>
          {type === 'theory'
            ? 'Opret teorihold'
            : bookFor
              ? `Opret og book til ${bookFor.firstName}`
              : 'Opret ledig tid'}
        </Button>
      </div>
      {type === 'driving' && (
        <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">
          Elever kan selv booke tider med start fra kl. 08.00 til og med 17.00.
          En tid med begge geartyper er én bil ad gangen: når eleven booker den
          ene, er tiden optaget for den anden. Når du booker direkte til en
          elev, gælder elevernes egne tidsgrænser ikke, men tiden må ikke
          overlappe elevens eller dine andre tider.
        </p>
      )}
      {error && (
        <div className="sm:col-span-2 lg:col-span-3">
          <Notice kind="error">{error}</Notice>
        </div>
      )}
    </form>
  );
}
