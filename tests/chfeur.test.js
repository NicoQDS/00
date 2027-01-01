/*
 * =============================================================================
 * tests/chfeur.test.js — checks for CHF-EUR's exchange rates (rates.js)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small checks, like tests/networth.test.js: the European Central Bank's answer
 *   is read correctly. All rates are made up.
 *
 * HOW TO RUN IT
 *   In a terminal, in the 00 folder:   node --test tests/
 * =============================================================================
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRates } from '../apps/chfeur/js/rates.js';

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
