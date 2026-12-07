import type { AiPrompt } from './providers/ai-provider';

export interface LessonFact {
  date: string;
  type: 'driving' | 'theory';
  status: 'completed' | 'no_show';
  note: string | null;
}

export interface ProgressFact {
  drivingCompleted: number;
  drivingGoal: number;
  theoryCompleted: number;
  theoryGoal: number;
  noShows: number;
}

/**
 * Builds the prompt from facts only. Data minimisation: no name, e-mail, phone or id is sent to the
 * model, only what the summary needs (Database Security: what data must never be exposed?).
 */
export function buildStudentSummaryPrompt(
  progress: ProgressFact,
  lessons: LessonFact[],
): AiPrompt {
  const facts = lessons
    .map(
      (l) =>
        `- ${l.date} ${l.type === 'driving' ? 'køretime' : 'teori'}` +
        `${l.status === 'no_show' ? ' (udeblev)' : ''}: ${l.note ?? 'ingen note'}`,
    )
    .join('\n');
  return {
    system:
      'Du er assistent for en dansk kørelærer. Skriv en kort, saglig status på dansk om en køreskoleelev ' +
      'på 3-5 sætninger: styrker, hvad der skal øves, og hvor tæt eleven er på køreprøven. ' +
      'Brug kun de oplysninger, du får. Opfind intet. Ingen overskrifter eller punktopstillinger.',
    user:
      `Fremskridt: ${progress.drivingCompleted} af ${progress.drivingGoal} køretimer, ` +
      `${progress.theoryCompleted} af ${progress.theoryGoal} teoritimer, ${progress.noShows} udeblivelser.\n` +
      `Seneste lektioner (nyeste først):\n${facts}`,
  };
}
