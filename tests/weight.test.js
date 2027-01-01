/*
 * =============================================================================
 * tests/weight.test.js — checks for Peso's numbers (apps/weight/js/values.js)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small checks, like tests/networth.test.js. All numbers are made up.
 *
 * HOW TO RUN IT
 *   In a terminal, in the 00 folder:   node --test tests/*.test.js
 * =============================================================================
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../core/js/dates.js';
import {
  readKg, readHeight, formatKg, formatChange, weightOn, changeSince, summary, trend, bmi, bmiRange, axisValues,
} from '../apps/weight/js/values.js';

const entries = [{ day: '2026-12-01', kg: 74 }, { day: '2026-12-11', kg: 72 }, { day: '2026-12-21', kg: 73 }];

test('readKg: comma or dot, 1 decimal, within the limits', () => {
  for (const [text, kg] of Object.entries({ '72,4': 72.4, '72.4': 72.4, 72: 72, '72,46': 72.5, '20': 20, '300': 300 })) {
    assert.equal(readKg(text), kg, text);
  }
  for (const text of ['', 'abc', '724', '19,9', '300,1', '-72']) assert.equal(readKg(text), null, text);
});

test('readHeight: centimetres or metres', () => {
  for (const [text, cm] of Object.entries({ 178: 178, '1,78': 178, '1.78': 178, '178,5': 178.5 })) {
    assert.equal(readHeight(text), cm, text);
  }
  for (const text of ['', '17', '300', '0']) assert.equal(readHeight(text), null, text);
});

test('texts: always 1 decimal, the sign of a change, no "-0"', () => {
  assert.equal(formatKg(72), '72,0');
  assert.equal(formatKg(null), '–');
  assert.deepEqual([0.84, -1.2, 0, -0.04, null].map(formatChange), ['+0,8', '−1,2', '0,0', '0,0', '–']);
});

test('weightOn: between two saved days, in proportion', () => {
  assert.equal(weightOn(entries, '2026-12-11'), 72);
  assert.equal(weightOn(entries, '2026-12-06'), 73);
  assert.equal(weightOn(entries, '2026-11-30'), null);
  assert.equal(weightOn(entries, '2026-12-22'), null);
  assert.equal(weightOn([], '2026-12-22'), null);
});

test('changeSince: the newest minus then', () => {
  assert.equal(changeSince(entries, '2026-12-01'), -1);
  assert.equal(changeSince(entries, '2026-12-16'), 0.5);
  assert.equal(changeSince(entries, '2025-12-21'), null);
});

test('summary', () => {
  assert.deepEqual(summary(entries), { min: 72, average: 73, max: 74 });
  assert.deepEqual(summary([]), { min: null, average: null, max: null });
});

test('trend: finds again a 3rd-degree curve, also with uneven days', () => {
  const curve = (n) => 75 - 0.1 * n + 0.004 * n ** 2 - 0.00003 * n ** 3; // n = days from the first
  const points = [0, 3, 10, 24, 50, 61, 90].map((n) => ({ day: addDays('2026-10-01', n), kg: curve(n) }));
  const at = trend(points);
  for (const n of [0, 7, 45, 90]) assert.ok(Math.abs(at(addDays('2026-10-01', n)) - curve(n)) < 1e-6, String(n));
  // The same weight every day = a flat curve; fewer than 5 days = no curve.
  assert.ok(Math.abs(trend(points.map((p) => ({ ...p, kg: 72 })))('2026-11-01') - 72) < 1e-6);
  assert.equal(trend(points.slice(0, 4)), null);
});

test('bmi and its ranges, at the limits', () => {
  assert.equal(bmi(72.4, 178), 22.9);
  assert.equal(bmi(72.4, null), null);
  assert.equal(bmi(null, 178), null);
  assert.deepEqual([18.4, 18.5, 24.9, 25, 29.9, 30].map(bmiRange), ['under', 'normal', 'normal', 'over', 'over', 'obese']);
});

test('axisValues: round, covers every value, never more than 6 lines', () => {
  for (const values of [[72.4], [72, 72.1], [70, 76.3], [55, 120], [20, 300], [70, 72]]) {
    const axis = axisValues(values);
    assert.ok(axis[0] <= Math.min(...values) && axis.at(-1) >= Math.max(...values), String(values));
    assert.ok(axis.length >= 3 && axis.length <= 6, String(values));
  }
});
