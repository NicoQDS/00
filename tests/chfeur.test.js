/*
 * =============================================================================
 * tests/chfeur.test.js — checks for CHF-EUR's exchange rates and fees (rates.js)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small checks, like tests/networth.test.js: the European Central Bank's answer
 *   is read correctly, the fee is taken off, and
 *   the signal's colour follows the last year's rates. All rates are made up.
 *
 * HOW TO RUN IT
 *   In a terminal, in the 00 folder:   node --test tests/
 * =============================================================================
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRates, afterFee, signalOf, START_LIMITS } from '../apps/chfeur/js/rates.js';

const HEAD = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE';
const line = (day, value) => `EXR.D.CHF.EUR.SP00.A,D,CHF,EUR,SP00,A,${day},${value}`;

test('parseRates: both directions, oldest first, days without a value left out', () => {
  const csv = [HEAD, line('2026-12-30', '0.8'), line('2026-12-29', '1.25'), line('2026-12-25', ''), line('2026-12-26', 'NaN')].join('\r\n');
  assert.deepEqual(parseRates(csv), [
    { day: '2026-12-29', eurInChf: 1.25, chfInEur: 0.8 },
    { day: '2026-12-30', eurInChf: 0.8, chfInEur: 1.25 },
  ]);
});

test('parseRates refuses an unexpected answer', () => {
  for (const text of ['', '<html></html>', HEAD]) assert.throws(() => parseRates(text));
});

test('afterFee: the fee, in basis points, is taken off the amount', () => {
  const cents = (value) => Math.round(value * 100) / 100;
  assert.equal(cents(afterFee(10000, 1.1, 0)), 11000);
  assert.equal(cents(afterFee(10000, 1.1, 40)), 10956);
  assert.equal(cents(afterFee(10000, 1.1, 95)), 10895.5);
});

test('signalOf: the newest rate between the lowest and the highest of 12 months', () => {
  const level = (newest, limits = START_LIMITS) => signalOf([
    { day: '2025-06-01', chfInEur: 9 },   // more than a year before: doesn't count
    { day: '2026-01-02', chfInEur: 1 },
    { day: '2026-06-01', chfInEur: 2 },
    { day: '2026-12-31', chfInEur: newest },
  ], limits).level;
  assert.deepEqual([1, 1.49, 1.5, 1.75, 1.76, 2, 3].map((newest) => level(newest)), ['low', 'low', 'middle', 'middle', 'high', 'high', 'high']);
  assert.equal(signalOf([{ day: '2026-12-31', chfInEur: 1 }], START_LIMITS).level, 'low'); // only one day
  const other = { yellow_from: 20, green_above: 40 };
  assert.deepEqual([1.19, 1.3, 1.41].map((newest) => level(newest, other)), ['low', 'middle', 'high']);
});
