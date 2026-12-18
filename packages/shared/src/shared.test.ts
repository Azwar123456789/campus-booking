/**
 * Unit tests for the shared rules and formatting that the API, the web portal and the mobile app all
 * rely on. Run with Node's built-in test runner (no extra packages): npm run test -w @campus-booking/shared
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isPastCancellationDeadline,
  isWithinStudentBookingHours,
  offersGear,
} from './domain.ts';
import {
  capitalizeFirst,
  dayKey,
  gearLabel,
  lessonUnits,
  minutes,
  time,
} from './format.ts';
import { fallbackErrorMessage } from './api.ts';
import { groupBookings } from './bookings.ts';
import { progressText } from './format.ts';

const HOUR = 60 * 60 * 1000;

describe('lessonUnits', () => {
  it('counts a 90-minute driving lesson as two 45-minute lessons', () => {
    assert.equal(minutes('2026-12-17T08:00:00Z', '2026-12-17T09:30:00Z'), 90);
    assert.equal(
      lessonUnits('2026-12-17T08:00:00Z', '2026-12-17T09:30:00Z'),
      2,
    );
  });
  it('rounds down a part of a lesson', () => {
    assert.equal(
      lessonUnits('2026-12-17T08:00:00Z', '2026-12-17T09:00:00Z'),
      1,
    );
  });
});

describe('isPastCancellationDeadline', () => {
  const now = Date.parse('2026-12-10T08:00:00Z');
  it('allows cancelling more than 24 hours before', () => {
    assert.equal(
      isPastCancellationDeadline(new Date(now + 25 * HOUR).toISOString(), now),
      false,
    );
  });
  it('refuses cancelling less than 24 hours before', () => {
    assert.equal(
      isPastCancellationDeadline(new Date(now + 23 * HOUR).toISOString(), now),
      true,
    );
  });
  it('uses another deadline when given', () => {
    assert.equal(
      isPastCancellationDeadline(
        new Date(now + 5 * HOUR).toISOString(),
        now,
        4,
      ),
      false,
    );
  });
});

describe('isWithinStudentBookingHours (Danish time)', () => {
  it('accepts 08:00 and 17:00 and refuses 07:30 and 17:30 (winter time, UTC+1)', () => {
    assert.equal(
      isWithinStudentBookingHours(new Date('2026-12-17T07:00:00Z')),
      true,
    );
    assert.equal(
      isWithinStudentBookingHours(new Date('2026-12-17T16:00:00Z')),
      true,
    );
    assert.equal(
      isWithinStudentBookingHours(new Date('2026-12-17T06:30:00Z')),
      false,
    );
    assert.equal(
      isWithinStudentBookingHours(new Date('2026-12-17T16:30:00Z')),
      false,
    );
  });
});

describe('offersGear', () => {
  it('matches a slot with both gear types and the exact gear type only', () => {
    assert.equal(offersGear('both', 'manual'), true);
    assert.equal(offersGear('automatic', 'automatic'), true);
    assert.equal(offersGear('automatic', 'manual'), false);
    assert.equal(offersGear(null, 'manual'), false);
  });
});

describe('formatting', () => {
  it('shows Danish time and day, whatever the device time zone', () => {
    assert.equal(time('2026-12-17T08:00:00Z'), '09.00');
    assert.equal(dayKey('2026-12-17T23:30:00Z'), '2026-12-18');
  });
  it('capitalises only the first word (Danish months are lower case)', () => {
    assert.equal(
      capitalizeFirst('torsdag 10. december'),
      'Torsdag 10. december',
    );
  });
  it('labels gear types', () => {
    assert.equal(gearLabel('automatic'), 'Automatgear');
    assert.equal(gearLabel(null), '');
  });
  it('explains HTTP errors without an error code', () => {
    assert.equal(
      fallbackErrorMessage(401),
      'Forkert e-mail eller adgangskode.',
    );
    assert.equal(fallbackErrorMessage(500), 'Noget gik galt. Prøv igen.');
  });
});

describe('groupBookings', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  const b = (id: string, status: string, type: string, startsAt: string) => ({
    id,
    status: status as 'booked',
    lesson: { type: type as 'driving', startsAt },
  });
  const list = [
    b('next', 'booked', 'driving', '2026-12-17T08:00:00Z'),
    b('later', 'booked', 'theory', '2026-12-20T08:00:00Z'),
    b('done-old', 'completed', 'driving', '2026-12-01T08:00:00Z'),
    b('done-new', 'no_show', 'theory', '2026-12-10T08:00:00Z'),
    b('started', 'booked', 'driving', '2026-12-16T11:00:00Z'),
    b('cancel', 'cancelled', 'driving', '2026-12-18T08:00:00Z'),
  ];

  it('puts the next appointment first and the most recent earlier one first', () => {
    const g = groupBookings(list, now);
    assert.deepEqual(
      g.upcoming.map((x) => x.id),
      ['next', 'later'],
    );
    assert.deepEqual(
      g.earlier.map((x) => x.id),
      ['started', 'done-new', 'done-old'],
    );
    assert.deepEqual(
      g.cancelled.map((x) => x.id),
      ['cancel'],
    );
  });

  it('filters on driving or theory', () => {
    const g = groupBookings(list, now, 'theory');
    assert.deepEqual(
      g.upcoming.map((x) => x.id),
      ['later'],
    );
    assert.deepEqual(
      g.earlier.map((x) => x.id),
      ['done-new'],
    );
    assert.equal(g.cancelled.length, 0);
  });
});

describe('progressText', () => {
  it('shows extra lessons beyond the goal separately', () => {
    assert.equal(progressText(6, 19), '6 af 19');
    assert.equal(progressText(19, 19), '19 af 19');
    assert.equal(progressText(20, 19), '19 af 19 + 1 ekstra');
    assert.equal(progressText(3, 0), '3 af 0');
  });
});
