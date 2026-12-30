/*
 * =============================================================================
 * apps/networth/js/rate.js — reads the TUR from the European Central Bank
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The TUR ("tasso unico di riferimento") is the ECB's main refinancing rate.
 *   Some accounts pay "TUR + something" (docs/networth.md §3.4): nobody types
 *   it, the page asks the ECB's free public data service.
 *   Only the rate is asked for: nothing about you or your amounts is sent.
 *
 * WHO USES IT
 *   apps/networth/js/entry-form.js, when the form opens.
 *
 * IF IT STOPS WORKING
 *   The form keeps working with the last saved rate. The series can be looked
 *   up on data.ecb.europa.eu: FM.D.U2.EUR.4F.KR.MRR_FR.LEV.
 * =============================================================================
 */

// The daily series of the rate; lastNObservations=1 = only the newest value,
// up to the day added at the end (endPeriod).
const TUR_URL = 'https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.MRR_FR.LEV?lastNObservations=1&format=jsondata&endPeriod=';

/*
 * loadTur(day) — the TUR on a day ('2026-12-29'), in percent, e.g. 2.15.
 * Throws an error when the ECB can't be reached within 8 seconds or its
 * answer isn't as expected.
 */
export async function loadTur(day) {
  const response = await fetch(TUR_URL + day, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`ECB: ${response.status}`);
  const data = await response.json();
  // The answer holds one series, with one observation: [value, …].
  const series = Object.values(data.dataSets[0].series)[0];
  const value = Object.values(series.observations).at(-1)[0];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('ECB: no value');
  return value;
}
