/*
 * =============================================================================
 * apps/networth/js/sample.js — made-up numbers, shown while there's no data
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Fake saved days, so the page has something to show before the first save.
 *   They're never saved. As soon as you have saved once, the app shows only
 *   the real data (see start() in js/app.js).
 *
 *   PRIVACY: this file is public. Only made-up numbers here, never real ones.
 *
 * WHO USES IT
 *   apps/networth/js/app.js.
 *
 * HOW TO REMOVE IT
 *   Delete this file, its line in the list of sw.js, and in js/app.js the
 *   import and the code that uses it. Then increase APP_VERSION in sw.js.
 * =============================================================================
 */

import { monthsBefore } from './values.js';

// Each category's fake value today, and how much it grows every month.
const SAMPLE = {
  immobili: { value: 120000, monthly: 500 },
  banche: { value: 20000, monthly: 110 },
  portafoglio: { value: 50000, monthly: 550 },
  previdenza: { value: 30000, monthly: 300 },
};

/*
 * sampleDays(today) — 72 fake days, one a month (6 years), oldest first, up to
 * today, in the same shape as toDays() in js/values.js.
 * Input: today as 'YYYY-MM-DD'.
 */
export function sampleDays(today) {
  return Array.from({ length: 72 }, (_, i) => {
    const ago = 71 - i; // how many months before today
    const parts = Object.fromEntries(Object.entries(SAMPLE)
      .map(([category, { value, monthly }]) => [category, value - monthly * ago]));
    return {
      day: monthsBefore(today, ago),
      net_worth: Object.values(parts).reduce((a, b) => a + b, 0),
      parts,
    };
  });
}
