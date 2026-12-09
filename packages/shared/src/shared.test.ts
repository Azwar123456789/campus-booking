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
