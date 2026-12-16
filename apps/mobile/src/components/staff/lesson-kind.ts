import type { CalendarLesson } from '@campus-booking/shared';

export type LessonKind =
  'free' | 'booked' | 'completed' | 'cancelled' | 'theory';

/** How a lesson looks in the calendar; the same five kinds as the web portal's calendar legend. */
export function kindOf(l: CalendarLesson): LessonKind {
  if (l.status === 'cancelled') return 'cancelled';
  if (l.status === 'completed') return 'completed';
  if (l.type === 'theory') return 'theory';
  return l.participants.length > 0 ? 'booked' : 'free';
}

export const KIND_LABELS: Record<LessonKind, string> = {
  free: 'Ledig',
  booked: 'Booket',
  completed: 'Gennemført',
  cancelled: 'Aflyst',
  theory: 'Teori',
};

/** Background and text colour per kind (Campus Køreskole's navy and yellow, plus status colours). */
export const KIND_COLORS: Record<LessonKind, { bg: string; fg: string }> = {
  free: { bg: '#e7f6ee', fg: '#067647' },
  booked: { bg: '#e7edf6', fg: '#0f2a52' },
  completed: { bg: '#f1f3f6', fg: '#5b6676' },
  cancelled: { bg: '#fdecea', fg: '#b42318' },
  theory: { bg: '#fef3c7', fg: '#78350f' },
};
