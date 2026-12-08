'use client';

import { useState } from 'react';
import { addDays, sameDay, startOfWeek, weekNumber } from '../lib/week';
import { Button } from './ui';

export type EventKind =
  'free' | 'booked' | 'completed' | 'cancelled' | 'theory' | 'mine';

export interface CalendarEvent {
  id: string;
  start: string;
  end: string;
  kind: EventKind;
  title: string;
  subtitle?: string;
}

const STYLE: Record<EventKind, string> = {
  free: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  booked: 'border-navy bg-navy text-white hover:bg-navy-dark',
  mine: 'border-cta-dark bg-cta text-navy hover:bg-cta-dark',
  completed: 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200',
  cancelled:
    'border-red-200 bg-red-50 text-red-700 line-through decoration-red-300 hover:bg-red-100',
  theory: 'border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100',
};

export const LEGEND: Record<EventKind, string> = {
  free: 'Ledig',
  booked: 'Booket',
  mine: 'Din booking',
  completed: 'Gennemført',
  cancelled: 'Aflyst',
  theory: 'Teori',
};

const FIRST_HOUR = 7;
const LAST_HOUR = 21;
const HOUR_PX = 56;

/** Week view navigation: previous, this week, next. */
export function WeekNav({
  week,
  onChange,
}: {
  week: Date;
  onChange: (week: Date) => void;
}) {
  const end = addDays(week, 6);
  const label = `${week.toLocaleDateString('da-DK', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        onClick={() => onChange(addDays(week, -7))}
        aria-label="Forrige uge"
      >
        ‹
      </Button>
      <Button
        variant="secondary"
        onClick={() => onChange(startOfWeek(new Date()))}
      >
        I dag
      </Button>
      <Button
        variant="secondary"
        onClick={() => onChange(addDays(week, 7))}
        aria-label="Næste uge"
      >
        ›
      </Button>
      <span className="ml-1 text-sm font-medium text-navy">
        Uge {weekNumber(week)} · {label}
      </span>
    </div>
  );
}

export function Legend({ kinds }: { kinds: EventKind[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-muted">
      {kinds.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded border ${STYLE[k]}`} />
          {LEGEND[k]}
        </span>
      ))}
    </div>
  );
}

/**
 * A Google-Calendar-like week: one column per day, events placed by time. On small screens only one
 * day is shown at a time, with a day picker, so nothing has to scroll sideways.
 */
export function WeekCalendar({
  week,
  events,
  onSelect,
  today,
}: {
  week: Date;
  events: CalendarEvent[];
  onSelect: (id: string) => void;
  today: number;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const todayDate = new Date(today);
  const initial = days.findIndex((d) => sameDay(d, todayDate));
  const [mobileDay, setMobileDay] = useState(initial >= 0 ? initial : 0);
  const hours = Array.from(
    { length: LAST_HOUR - FIRST_HOUR },
    (_, i) => FIRST_HOUR + i,
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div
        className="flex gap-1 overflow-x-auto border-b border-line p-2 md:hidden"
        role="tablist"
        aria-label="Dag"
      >
        {days.map((d, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={mobileDay === i}
            onClick={() => setMobileDay(i)}
            className={`min-w-12 rounded-xl px-2 py-1 text-center text-xs ${mobileDay === i ? 'bg-navy text-white' : 'text-muted'}`}
          >
            {d.toLocaleDateString('da-DK', { weekday: 'short' })}
            <span className="block text-base font-semibold">{d.getDate()}</span>
          </button>
        ))}
      </div>
      <div className="hidden grid-cols-[3.5rem_repeat(7,1fr)] border-b border-line md:grid">
        <div />
        {days.map((d, i) => (
          <div
            key={i}
            className={`border-l border-line px-2 py-2 text-center text-xs capitalize ${sameDay(d, todayDate) ? 'font-semibold text-navy' : 'text-muted'}`}
          >
            {d.toLocaleDateString('da-DK', { weekday: 'short' })}
            <span
              className={`mx-auto block w-8 rounded-full text-base ${sameDay(d, todayDate) ? 'bg-cta text-navy' : ''}`}
            >
              {d.getDate()}
            </span>
          </div>
        ))}
      </div>
      <div className="max-h-[70vh] overflow-y-auto">
        <div className="grid grid-cols-[3.5rem_1fr] md:grid-cols-[3.5rem_repeat(7,1fr)]">
          <div className="relative" style={{ height: hours.length * HOUR_PX }}>
            {hours.map((h, i) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-2 text-[11px] text-muted"
                style={{ top: i * HOUR_PX }}
              >
                {i === 0 ? '' : `${String(h).padStart(2, '0')}:00`}
              </span>
            ))}
          </div>
          {days.map((d, i) => {
            const dayEvents = events.filter((e) =>
              sameDay(new Date(e.start), d),
            );
            return (
              <div
                key={i}
                className={`relative border-l border-line ${i === mobileDay ? '' : 'hidden md:block'} ${sameDay(d, todayDate) ? 'bg-cta/5' : ''}`}
                style={{
                  height: hours.length * HOUR_PX,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, #e2e6ec ${HOUR_PX - 1}px, #e2e6ec ${HOUR_PX}px)`,
                }}
              >
                {dayEvents.map((e) => {
                  const s = new Date(e.start);
                  const top =
                    (s.getHours() + s.getMinutes() / 60 - FIRST_HOUR) * HOUR_PX;
                  const height = Math.max(
                    ((new Date(e.end).getTime() - s.getTime()) / 3_600_000) *
                      HOUR_PX -
                      2,
                    22,
                  );
                  return (
                    <button
                      key={e.id}
                      onClick={() => onSelect(e.id)}
                      className={`absolute left-1 right-1 overflow-hidden rounded-lg border px-2 py-1 text-left text-xs shadow-sm transition ${STYLE[e.kind]}`}
                      style={{ top: Math.max(top, 0), height }}
                    >
                      <span className="block font-semibold">
                        {s.toLocaleTimeString('da-DK', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        {e.title}
                      </span>
                      {e.subtitle && (
                        <span className="block truncate opacity-80">
                          {e.subtitle}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
