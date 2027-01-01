/*
 * =============================================================================
 * apps/chfeur/js/rates.js — reads the CHF-EUR exchange rate from the ECB
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The European Central Bank publishes one euro / Swiss franc rate per working
 *   day (around 16:00), since 1999. This file asks its free public data service
 *   for all of them, the same service that gives Patrimonio the TUR
 *   (apps/networth/js/rate.js). Nothing about you is sent, nothing is saved.
 *
 * WHO USES IT
 *   apps/chfeur/js/app.js, chart.js, convert.js and signal.js. parseRates(), afterFee() and signalOf() are checked by tests/chfeur.test.js.
 *
 * WHICH WAY ROUND
 *   The ECB says how many FRANCS one euro is worth (e.g. 0,9300). The chart needs
 *   the opposite, how many EUROS one franc is worth: 1 / 0,9300 = 1,0753.
 *   Every day keeps both.
 *
 * IF IT STOPS WORKING
 *   The card says that the rate can't be reached. The series can be looked up on
 *   data.ecb.europa.eu: EXR.D.CHF.EUR.SP00.A.
 * =============================================================================
 */

import { monthsBefore } from '../../networth/js/values.js';

// The two ways to read a rate, by the currency of the result: its name on the
// page, the sign written before the value and where the value is in each day.
export const VALUES = {
  eur: { name: '1 CHF', sign: '€', field: 'chfInEur' },  // 1 CHF = € 1,0753
  chf: { name: '1 EUR', sign: 'CHF', field: 'eurInChf' }, // 1 EUR = CHF 0,9300
};

/*
 * afterFee(chf, rate, feeBp) — the euros you get for "chf" francs.
 * Inputs: rate  — how many euros 1 CHF is worth;
 *         feeBp — the provider's fee in basis points (40 = 0,40%), taken off the
 *                 amount. Example: afterFee(10000, 1.1, 40) → 10956.
 */
export function afterFee(chf, rate, feeBp) {
  return chf * rate * (1 - feeBp / 10000);
}

// The signal's limits until someone changes them, in percent (the same ones are in
// supabase/chfeur.sql).
export const START_LIMITS = { yellow_from: 50, green_above: 75 };

/*
 * signalOf(rates, limits) — is it a good moment to change francs into euros?
 * Looks at where the newest rate (euros for 1 CHF) is between the lowest and the
 * highest of the last 12 months: 0 = the lowest, 100 = the highest.
 * Inputs:  rates  — every daily rate, oldest first;
 *          limits — { yellow_from, green_above }, in percent.
 * Returns: { percent, level }, level = 'low' (below yellow_from), 'high' (above
 *          green_above) or 'middle'.
 */
export function signalOf(rates, limits) {
  const newest = rates.at(-1);
  const from = monthsBefore(newest.day, 12);
  const values = rates.filter(({ day }) => day >= from).map(({ chfInEur }) => chfInEur);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const percent = highest > lowest ? ((newest.chfInEur - lowest) / (highest - lowest)) * 100 : 0;
  return { percent, level: percent > limits.green_above ? 'high' : percent >= limits.yellow_from ? 'middle' : 'low' };
}

// The daily series. detail=dataonly = only dates and values, without notes;
// format=csvdata = plain text, one day per line, smaller than the other formats.
const RATES_URL = 'https://data-api.ecb.europa.eu/service/data/EXR/D.CHF.EUR.SP00.A?detail=dataonly&format=csvdata';

/*
 * parseRates(csv) — reads the ECB's answer. CSV = a table as text: the first line
 * has the columns' names, then one line per day, with commas between the cells.
 * The two columns needed are found by name, so their position doesn't matter.
 * Returns, oldest first: [{ day: '2026-12-29', eurInChf: 0.93, chfInEur: 1.0753 }, …].
 * Days without a number (some bank holidays) are left out.
 * Throws an error when the text isn't as expected.
 */
export function parseRates(csv) {
  const [head, ...lines] = csv.trim().split(/\r?\n/).map((line) => line.split(','));
  const dayAt = head.indexOf('TIME_PERIOD');
  const valueAt = head.indexOf('OBS_VALUE');
  if (dayAt < 0 || valueAt < 0) throw new Error('ECB: unexpected answer');
  const rates = lines
    .map((cells) => ({ day: cells[dayAt], eurInChf: Number(cells[valueAt]) }))
    .filter(({ day, eurInChf }) => /^\d{4}-\d{2}-\d{2}$/.test(day) && eurInChf > 0)
    .map((rate) => ({ ...rate, chfInEur: 1 / rate.eurInChf }))
    // Days are "YYYY-MM-DD", so comparing them as text puts them in order.
    .sort((a, b) => a.day.localeCompare(b.day));
  if (rates.length === 0) throw new Error('ECB: no values');
  return rates;
}

/*
 * loadRates(from) — every daily rate since 1999, or since the day "from"
 * ('2025-12-01'), as parseRates() gives them.
 * Throws an error when the ECB can't be reached within 10 seconds.
 * Called when the page opens; with "from", by menu-signal.js.
 */
export async function loadRates(from = '') {
  const response = await fetch(from ? `${RATES_URL}&startPeriod=${from}` : RATES_URL, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`ECB: ${response.status}`);
  return parseRates(await response.text());
}
