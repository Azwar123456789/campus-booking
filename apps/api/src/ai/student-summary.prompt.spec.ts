import { buildStudentSummaryPrompt } from './student-summary.prompt';

describe('buildStudentSummaryPrompt', () => {
  const prompt = buildStudentSummaryPrompt(
    {
      drivingCompleted: 12,
      drivingGoal: 20,
      theoryCompleted: 29,
      theoryGoal: 29,
      noShows: 1,
    },
    [
      {
        date: '2026-12-01',
        type: 'driving',
        status: 'completed',
        note: 'Rundkørsel sikkert',
      },
      { date: '2026-11-28', type: 'driving', status: 'no_show', note: null },
    ],
  );

  it('contains the progress and one line per lesson', () => {
    expect(prompt.user).toContain('12 af 20 køretimer');
    expect(prompt.user).toContain('- 2026-12-01 køretime: Rundkørsel sikkert');
    expect(prompt.user).toContain(
      '- 2026-11-28 køretime (udeblev): ingen note',
    );
  });

  it('sends no personal data (data minimisation)', () => {
    expect(prompt.user).not.toMatch(/@|\+45|[0-9a-f]{8}-[0-9a-f]{4}-/);
  });
});
