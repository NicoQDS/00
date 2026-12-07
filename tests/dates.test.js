/*
 * =============================================================================
 * tests/dates.test.js — checks for the date maths in core/js/dates.js
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   A list of small checks: "this function, given this day, must answer that".
 *   If someone changes core/js/dates.js by mistake, a check fails and says
 *   which one, before a wrong date ever reaches the phones.
 *
 * HOW TO RUN IT
 *   In a terminal, in the 00 folder:   node --test tests/
 *   Every check that passes prints "ok"; a failing one prints "not ok" with
 *   what it expected and what it got. Nothing to install: "node:test" and
 *   "node:assert" come with Node.js itself.
 *
 * WHY ONLY dates.js
 *   It is plain maths with no page around it, so Node can load it directly.
 *   The other calendar files need a browser page (buttons, Supabase).
 * =============================================================================
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeDate, parts, addDays, sameDayInYear, weekday, isWeekend, daysBetween, easterSunday,
} from '../core/js/dates.js';

// makeDate / parts: from three numbers to a day string, and back.
test('makeDate and parts', () => {
  assert.equal(makeDate(2026, 1, 5), '2026-01-05');
  assert.deepEqual(parts('2026-01-05'), { year: 2026, month: 1, day: 5 });
});

// addDays: across the end of a month, a year, and 29 February.
test('addDays', () => {
  assert.equal(addDays('2026-01-30', 3), '2026-02-02');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // 2028 is a leap year
  assert.equal(addDays('2027-02-28', 1), '2027-03-01'); // 2027 is not
});

// sameDayInYear: yearly events (birthdays); 29 February becomes 28 February
// in years that don't have it.
test('sameDayInYear', () => {
  assert.equal(sameDayInYear('1990-05-12', 2027), '2027-05-12');
  assert.equal(sameDayInYear('2024-02-29', 2027), '2027-02-28');
  assert.equal(sameDayInYear('2024-02-29', 2028), '2028-02-29');
});

// weekday / isWeekend: weeks start on Monday (1), Sunday is 7.
test('weekday and isWeekend', () => {
  assert.equal(weekday('2026-12-07'), 1); // a Monday
  assert.equal(weekday('2026-12-13'), 7); // a Sunday
  assert.equal(isWeekend('2026-12-12'), true);  // Saturday
  assert.equal(isWeekend('2026-12-11'), false); // Friday
});

// daysBetween: also across the summer-time changes (in Italy the clocks move
// on 29 March and 25 October 2026), where a day is 23 or 25 hours long.
test('daysBetween', () => {
  assert.equal(daysBetween('2026-01-01', '2026-01-05'), 4);
  assert.equal(daysBetween('2026-01-05', '2026-01-01'), -4);
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(daysBetween('2026-01-01', '2027-01-01'), 365);
  assert.equal(daysBetween('2028-01-01', '2029-01-01'), 366);
});

// easterSunday: known dates (Pasqua and, the day after, Pasquetta).
test('easterSunday', () => {
  assert.equal(easterSunday(2024), '2024-03-31');
  assert.equal(easterSunday(2025), '2025-04-20');
  assert.equal(easterSunday(2026), '2026-04-05');
  assert.equal(easterSunday(2027), '2027-03-28');
  assert.equal(easterSunday(2038), '2038-04-25'); // the latest possible date
});
