/*
 * =============================================================================
 * apps/networth/js/sample.js — made-up numbers, shown while there's no data
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Fake amounts and fake saved months, so the page has something to show
 *   while the database is empty. They're never saved. As soon as the database
 *   has one amount other than 0, or one saved month, the app shows only the
 *   real data (see start() in js/app.js).
 *
 *   PRIVACY: this file is public. Only made-up numbers here, never real ones.
 *
 * WHO USES IT
 *   apps/networth/js/app.js.
 *
 * HOW TO REMOVE IT
 *   Delete this file, its line in the list of sw.js, and in js/app.js the
 *   import and the "if" that uses it. Then increase APP_VERSION in sw.js.
 * =============================================================================
 */

import { ITEMS } from './items.js';

// Today's fake amount of each item, by its key (js/items.js).
export const SAMPLE_AMOUNTS = {
  home: 200000,
  mortgage: -80000,
  'bank-100': 9000,
  'bank-50': 20000,
  others: 1000,
  securities: 45000,
  'to-be-invested': 5000,
  'pension-fund': 30000,
};

// How much each item changes every month, going back in time from today.
const MONTHLY_CHANGE = {
  mortgage: 500, 'bank-100': 60, 'bank-50': 100, securities: 550, 'pension-fund': 300,
};

/*
 * sampleMonths(todayText) — 72 fake months (6 years), oldest first, up to
 * this month, in the same shape as loadMonths() in js/db.js. The newest one is worth the
 * same as SAMPLE_AMOUNTS.
 * Input: today as 'YYYY-MM-DD'.
 */
export function sampleMonths(todayText) {
  const [year, month] = todayText.split('-').map(Number);
  return Array.from({ length: 72 }, (_, i) => {
    const ago = 71 - i;                       // how many months before this one
    const n = year * 12 + (month - 1) - ago;  // the month, counted from year 0
    const items = {};
    for (const { key, share } of ITEMS) {
      const amount = (SAMPLE_AMOUNTS[key] ?? 0) - (MONTHLY_CHANGE[key] ?? 0) * ago;
      items[key] = amount * share;            // months store the counted value
    }
    return {
      month: `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}-01`,
      net_worth: Object.values(items).reduce((a, b) => a + b, 0),
      items,
    };
  });
}
