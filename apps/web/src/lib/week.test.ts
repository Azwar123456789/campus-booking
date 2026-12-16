/**
 * Unit tests for the portal's calendar helpers (week view). Node's built-in test runner, no extra
 * packages: npm run test -w @campus-booking/web. Dates are built in local time, like the portal.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, sameDay, startOfWeek, weekNumber } from './week.ts';

describe('startOfWeek', () => {
  it('returns Monday 00:00 for any day of the week', () => {
    const monday = startOfWeek(new Date(2026, 11, 16, 15, 30)); // Wednesday 16 Dec 2026
    assert.equal(monday.getDay(), 1);
    assert.equal(monday.getDate(), 14);
    assert.equal(monday.getHours(), 0);
  });

  it('treats Sunday as the last day of the week, not the first', () => {
    const monday = startOfWeek(new Date(2026, 11, 20, 12)); // Sunday 20 Dec 2026
    assert.equal(monday.getDate(), 14);
  });

  it('does not change the date it is given', () => {
    const date = new Date(2026, 11, 16, 15, 30);
    startOfWeek(date);
    assert.equal(date.getDate(), 16);
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    const next = addDays(new Date(2026, 11, 30), 3);
    assert.deepEqual(
      [next.getFullYear(), next.getMonth(), next.getDate()],
      [2027, 0, 2],
    );
  });
});

describe('weekNumber (ISO 8601, as in Danish calendars)', () => {
  it('numbers an ordinary week', () => {
    assert.equal(weekNumber(new Date(2026, 11, 16)), 51);
  });

  it('puts 1 January 2027 (a Friday) in week 53 of 2026', () => {
    assert.equal(weekNumber(new Date(2027, 0, 1)), 53);
  });

  it('starts week 1 of 2027 on Monday 4 January', () => {
    assert.equal(weekNumber(new Date(2027, 0, 4)), 1);
  });
});

describe('sameDay', () => {
  it('compares calendar days, not times', () => {
    assert.equal(
      sameDay(new Date(2026, 11, 16, 8), new Date(2026, 11, 16, 23)),
      true,
    );
    assert.equal(
      sameDay(new Date(2026, 11, 16, 23), new Date(2026, 11, 17, 0)),
      false,
    );
  });
});
