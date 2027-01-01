/*
 * =============================================================================
 * tests/networth.test.js — checks for Patrimonio's numbers (values.js)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small checks, like tests/dates.test.js: typed numbers are read correctly and
 *   the totals add up. All numbers are made up.
 *
 * HOW TO RUN IT
 *   In a terminal, in the 00 folder:   node --test tests/
 * =============================================================================
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, formatNumber, toDays, addUp, monthsBefore } from '../apps/networth/js/values.js';

test('parseNumber reads Italian numbers', () => {
  const cases = {
    '1234': 1234, '1.234': 1234, '1.234,56': 1234.56, '1234,5': 1234.5, '1234.56': 1234.56,
    '1.234.567': 1234567, '-20': -20, '0,15': 0.15, ' 50 % ': 50, '0': 0, '12,': 12,
  };
  for (const [text, value] of Object.entries(cases)) assert.equal(parseNumber(text), value, text);
  for (const text of ['', 'abc', '1,2,3', '1.23.4', '-', '1+2']) assert.equal(parseNumber(text), null, text);
});

test('what the form shows is read back as the same number', () => {
  for (const value of [0, 5, 1234, 1234.5, 200000, 1234567.89, -80]) {
    assert.equal(parseNumber(formatNumber(value)), value);
  }
});

test('toDays: percentages, debts and days in order', () => {
  const accounts = [{ id: 1, category: 'banche' }, { id: 2, category: 'immobili' }, { id: 3, category: 'immobili' }];
  const days = toDays(accounts, [
    { day: '2026-12-29', account_id: 1, amount: 1000, percent: 50 },
    { day: '2026-12-29', account_id: 2, amount: 9000, percent: 100 },
    { day: '2026-12-29', account_id: 3, amount: -4000, percent: 100 },
    { day: '2026-11-02', account_id: 1, amount: 300, percent: 100 },
  ]);
  assert.deepEqual(days, [
    { day: '2026-11-02', net_worth: 300, parts: { banche: 300 } },
    { day: '2026-12-29', net_worth: 5500, parts: { banche: 500, immobili: 5000 } },
  ]);
});

test('addUp: each person counts with their newest values up to that day', () => {
  const a = [{ day: '2026-11-01', net_worth: 100, parts: { banche: 100 } },
    { day: '2026-12-01', net_worth: 120, parts: { banche: 120 } }];
  const b = [{ day: '2026-11-15', net_worth: 50, parts: { banche: 20, immobili: 30 } },
    { day: '2026-12-01', net_worth: 60, parts: { immobili: 60 } }];
  assert.deepEqual(addUp(a, b), [
    { day: '2026-11-01', net_worth: 100, parts: { banche: 100 } },
    { day: '2026-11-15', net_worth: 150, parts: { banche: 120, immobili: 30 } },
    { day: '2026-12-01', net_worth: 180, parts: { banche: 120, immobili: 60 } },
  ]);
  assert.deepEqual(addUp(a, []), a);
  assert.deepEqual(addUp([], []), []);
});

test('monthsBefore', () => {
  assert.equal(monthsBefore('2026-12-29', 12), '2025-12-29');
  assert.equal(monthsBefore('2026-01-15', 6), '2025-07-15');
  assert.equal(monthsBefore('2026-03-31', 1), '2026-02-28');
  assert.equal(monthsBefore('2026-12-05', 60), '2021-12-05');
});
