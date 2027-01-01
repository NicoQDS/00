/*
 * =============================================================================
 * apps/networth/js/values.js — reading typed numbers, and adding up the entries
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Plain maths, with no page and no database around it:
 *     - parseNumber() / formatNumber(): from what you type ("1.234,56") to a
 *       number, and back;
 *     - toDays(): from the saved rows to one total per saved day;
 *     - addUp(): two people's saved days added up into one list;
 *     - monthsBefore(): the first day of the chart's range.
 *
 * WHO USES IT
 *   apps/networth/js/app.js and entry-form.js, and Peso (apps/weight/js/). Checked by
 *   tests/networth.test.js.
 *
 * HOW THE TOTALS ARE COUNTED (docs/networth.md §3.4)
 *   Each amount counts as amount × percent / 100: 1000 at 50% counts 500.
 *   Debts (the mortgage) are saved as negative amounts, so they lower the total.
 * =============================================================================
 */

import { parts, makeDate } from '../../../core/js/dates.js';

// Italian number format: 1234.5 → "1.234,5" (at most 2 decimals).
// useGrouping 'always' = the dot also in 4-digit numbers.
const NUMBER = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' });

/*
 * formatNumber(value) — a number as shown in the form's fields: "1.234,56".
 */
export function formatNumber(value) {
  return NUMBER.format(value);
}

/*
 * parseNumber(text) — reads a number typed the Italian way.
 *   "1.234,56" → 1234.56     (comma = decimals, dots = thousands)
 *   "1.234"    → 1234        (dots followed by exactly 3 digits = thousands)
 *   "1234.5"   → 1234.5      (some phone keyboards have only the dot)
 * Returns the number, or null when the text is empty or isn't a number.
 */
export function parseNumber(text) {
  let clean = text.replace(/[\s€%]/g, '').replace('−', '-');
  if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(clean)) clean = clean.replaceAll('.', '');
  clean = clean.replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null;
}

/*
 * toDays(accounts, entries) — adds up the saved rows, day by day.
 * Inputs: accounts — [{ id, category, … }, …];
 *         entries  — [{ day: '2026-12-29', account_id, amount, percent }, …].
 * Returns, oldest first, one line per saved day:
 *   [{ day, net_worth: 12345, parts: { banche: 2345, immobili: 10000 } }, …].
 */
export function toDays(accounts, entries) {
  const categoryOf = new Map(accounts.map((account) => [account.id, account.category]));
  const days = new Map();
  for (const { day, account_id: id, amount, percent } of entries) {
    const category = categoryOf.get(id);
    if (!category) continue;
    if (!days.has(day)) days.set(day, { day, net_worth: 0, parts: {} });
    const line = days.get(day);
    const counted = (amount * percent) / 100;
    line.net_worth += counted;
    line.parts[category] = (line.parts[category] ?? 0) + counted;
  }
  // Days are "YYYY-MM-DD", so comparing them as text puts them in order.
  return [...days.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

/*
 * addUp(a, b) — two people's saved days (from toDays) added up, for the aggregate
 * net worth. The two may save on different days, so on every day saved by either,
 * each person counts with their newest values up to that day (0 before their first).
 * Example: a has 100 on the 1st, b has 50 on the 3rd → 100 on the 1st, 150 on the 3rd.
 * Returns the same shape as toDays(), oldest first.
 */
export function addUp(a, b) {
  const all = [...new Set([...a, ...b].map((line) => line.day))].sort();
  return all.map((day) => {
    const sum = { day, net_worth: 0, parts: {} };
    for (const line of [a, b].map((list) => list.findLast((l) => l.day <= day))) {
      if (!line) continue;
      sum.net_worth += line.net_worth;
      for (const [category, value] of Object.entries(line.parts)) {
        sum.parts[category] = (sum.parts[category] ?? 0) + value;
      }
    }
    return sum;
  });
}

/*
 * monthsBefore(day, count) — the same day "count" months earlier, for the
 * chart's range. A day that doesn't exist (31 February) becomes the 28th.
 * Example: monthsBefore('2026-12-29', 12) → '2025-12-29'.
 */
export function monthsBefore(day, count) {
  const { year, month, day: d } = parts(day);
  const n = year * 12 + (month - 1) - count; // months counted from year 0
  const [y, m] = [Math.floor(n / 12), (n % 12) + 1];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate(); // day 0 of the next month
  return makeDate(y, m, Math.min(d, lastDay));
}
