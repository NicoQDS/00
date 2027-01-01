/*
 * =============================================================================
 * apps/weight/js/values.js — the maths of Peso
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Plain maths, with no page and no database around it:
 *     - readKg() / readHeight(): from what you type to a number;
 *     - formatKg() / formatChange(): from a number to the text shown;
 *     - weightOn() / changeSince(): how much the weight changed;
 *     - summary(): lowest, average and highest;
 *     - trend(): the curve that follows the chart's points;
 *     - bmi() / bmiRange(): the body mass index;
 *     - axisValues(): the values at the left of the chart.
 *
 * WHO USES IT
 *   The other files in apps/weight/js/. Checked by tests/weight.test.js.
 *   Typed numbers are read by parseNumber() of apps/networth/js/values.js
 *   ("72,4" and "72.4" are both fine).
 * =============================================================================
 */

import { daysBetween } from '../../../core/js/dates.js';
import { parseNumber } from '../../networth/js/values.js';

// The accepted values: the same limits as in supabase/weight.sql.
const KG = { min: 20, max: 300 };
const CM = { min: 100, max: 250 };

// A weight the Italian way, always 1 decimal: 72.4 → "72,4".
const ONE_DECIMAL = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/*
 * round1(value) — rounded to 1 decimal: 72.449 → 72.4. Adding 0 turns "-0" into 0.
 */
function round1(value) {
  return Math.round(value * 10) / 10 + 0;
}

/*
 * readKg(text) — a typed weight, e.g. "72,4" → 72.4 (rounded to 1 decimal), or
 * null when it isn't a number or is outside the limits.
 */
export function readKg(text) {
  const number = parseNumber(text);
  return number === null || number < KG.min || number > KG.max ? null : round1(number);
}

/*
 * readHeight(text) — a typed height in centimetres: "178" → 178. Metres are
 * understood too: "1,78" → 178. null when it isn't a height.
 */
export function readHeight(text) {
  const number = parseNumber(text);
  if (number === null) return null;
  const cm = round1(number < 3 ? number * 100 : number);
  return cm < CM.min || cm > CM.max ? null : cm;
}

/*
 * formatKg(value) — "72,4"; "–" when there is no value (null).
 */
export function formatKg(value) {
  return value === null ? '–' : ONE_DECIMAL.format(value);
}

/*
 * formatChange(value) — a difference with its sign: "+0,8", "−1,2", "0,0"; "–"
 * when there is none (null).
 */
export function formatChange(value) {
  if (value === null) return '–';
  const rounded = round1(value);
  const sign = { '1': '+', '-1': '−', '0': '' }[Math.sign(rounded)];
  return sign + ONE_DECIMAL.format(Math.abs(rounded));
}

/*
 * weightOn(entries, day) — the weight on a day. On a day without one, it's worked
 * out in proportion between the two saved days around it.
 * Example: 74 on the 1st and 72 on the 11th → 73 on the 6th.
 * Inputs: entries — the saved days, oldest first: [{ day, kg }, …].
 * Returns null for a day before the first or after the last one.
 */
export function weightOn(entries, day) {
  const after = entries.find((entry) => entry.day >= day);
  if (!after) return null;
  if (after.day === day) return after.kg;
  const before = entries.findLast((entry) => entry.day < day);
  if (!before) return null;
  const part = daysBetween(before.day, day) / daysBetween(before.day, after.day);
  return before.kg + (after.kg - before.kg) * part;
}

/*
 * changeSince(entries, day) — the newest weight minus the one on "day" (weightOn),
 * or null when the saved days don't go that far back.
 */
export function changeSince(entries, day) {
  const then = weightOn(entries, day);
  return then === null ? null : entries.at(-1).kg - then;
}

/*
 * summary(entries) — { min, average, max } of the saved weights, all null with none.
 * The average counts each saved day once.
 */
export function summary(entries) {
  if (entries.length === 0) return { min: null, average: null, max: null };
  const all = entries.map((entry) => entry.kg);
  return {
    min: Math.min(...all),
    average: all.reduce((a, b) => a + b, 0) / all.length,
    max: Math.max(...all),
  };
}

/*
 * trend(entries) — the TREND: the smooth curve that passes as close as possible to all
 * the points, as Excel's "polynomial trendline, order 3". Its formula is
 *   kg = a + b·x + c·x² + d·x³     (x = the day; "3rd power" = the x³)
 * and this function finds the a, b, c, d that leave the smallest distances from the
 * points ("least squares": the sum of the squared distances is as small as possible).
 * Input:  entries — the days shown, oldest first, each day once: [{ day, kg }, …].
 * Returns a function: at(day) → the curve's weight on that day; or null with fewer
 * than 5 days (with 4 or less the curve would just pass through every point).
 */
export function trend(entries) {
  if (entries.length < 5) return null;
  // 1. The days as numbers from -1 (first) to 1 (last): with big numbers, their
  //    powers would be huge and the result less exact.
  const first = entries[0].day;
  const half = daysBetween(first, entries.at(-1).day) / 2;
  const powers = (day) => {
    const x = daysBetween(first, day) / half - 1;
    return [1, x, x ** 2, x ** 3];
  };

  // 2. Four equations with the four unknowns a, b, c, d, one per row:
  //    the first 4 numbers multiply the unknowns, the 5th is the result.
  const rows = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]);
  for (const { day, kg } of entries) {
    const p = powers(day);
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) rows[r][c] += p[r] * p[c];
      rows[r][4] += p[r] * kg;
    }
  }

  // 3. Solve them ("Gauss elimination"): for each unknown, take the row where it
  //    counts the most, and use it to take that unknown out of the other rows.
  for (let i = 0; i < 4; i += 1) {
    let best = i;
    for (let r = i + 1; r < 4; r += 1) if (Math.abs(rows[r][i]) > Math.abs(rows[best][i])) best = r;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let r = 0; r < 4; r += 1) {
      if (r === i) continue;
      const times = rows[r][i] / rows[i][i];
      rows[r] = rows[r].map((value, c) => value - times * rows[i][c]);
    }
  }
  const factors = rows.map((row, i) => row[4] / row[i]);
  return (day) => powers(day).reduce((sum, power, i) => sum + factors[i] * power, 0);
}

/*
 * bmi(kg, cm) — the body mass index, rounded to 1 decimal: the weight divided by
 * the height in metres, twice. Example: bmi(72.4, 178) → 22.9.
 * null when the weight or the height is missing.
 */
export function bmi(kg, cm) {
  return kg === null || cm === null ? null : round1(kg / (cm / 100) ** 2);
}

/*
 * bmiRange(value) — the World Health Organization's range for ADULTS:
 *   below 18,5 'under' · 18,5–24,9 'normal' · 25–29,9 'over' · from 30 'obese'.
 * Returns the last part of a text's key (js/strings.js, 'wt.bmi.…').
 */
export function bmiRange(value) {
  if (value < 18.5) return 'under';
  if (value < 25) return 'normal';
  return value < 30 ? 'over' : 'obese';
}

/*
 * axisValues(values) — the round values to write at the left of the chart, from just
 * below the lowest to just above the highest, e.g. [70, 72, 74, 76].
 * The axis does NOT start from 0: a weight moves by a few kilos, and from 0 the
 * points would look all in a row. It always covers at least 2 kg, so that a change of 100
 * grams doesn't look huge.
 */
export function axisValues(values) {
  let [lo, hi] = [Math.min(...values), Math.max(...values)];
  if (hi - lo < 2) {
    const middle = (lo + hi) / 2;
    [lo, hi] = [middle - 1, middle + 1];
  }
  // The smallest of these steps that needs at most 5 spaces.
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 5);
  const from = Math.floor(lo / step);
  const to = Math.ceil(hi / step);
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}
