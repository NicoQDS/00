/*
 * =============================================================================
 * apps/calendar/js/holidays.js — the holidays shown in the calendar
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The list of holidays (docs/calendar.md §3.5): the Italian national ones plus
 *   Sant'Ambrogio (Milan). They're computed here in the browser; nothing is
 *   stored in the database. A holiday's row is light green and shows its name.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls holidayName(date) for every day row.
 *   Easter's date comes from core/js/dates.js (all date maths lives there).
 *
 * HOW TO ADD OR REMOVE A HOLIDAY
 *   - Same day every year: add (or delete) one line in FIXED_HOLIDAYS below,
 *     e.g.  '06-29': { it: 'San Pietro e Paolo', en: 'Saints Peter and Paul' },
 *     ("MM-DD": month first, then day, both with 2 digits.)
 *   - A holiday that moves with Easter: add a line in EASTER_HOLIDAYS, with how
 *     many days after Easter Sunday it falls (0 = Easter itself, 1 = Monday).
 * =============================================================================
 */

import { parts, addDays, easterSunday } from '../../../core/js/dates.js';
import { lang } from '../../../core/js/i18n.js';

// Holidays on the same day every year, keyed by "MM-DD".
const FIXED_HOLIDAYS = {
  '01-01': { it: 'Capodanno', en: 'New Year\'s Day' },
  '01-06': { it: 'Epifania', en: 'Epiphany' },
  '04-25': { it: 'Festa della Liberazione', en: 'Liberation Day' },
  '05-01': { it: 'Festa del Lavoro', en: 'Labour Day' },
  '06-02': { it: 'Festa della Repubblica', en: 'Republic Day' },
  '08-15': { it: 'Ferragosto', en: 'Assumption' },
  '10-04': { it: 'San Francesco', en: 'Saint Francis' }, // national holiday again from 2026
  '11-01': { it: 'Ognissanti', en: 'All Saints' },
  '12-07': { it: 'Sant\'Ambrogio', en: 'Saint Ambrose' }, // local: Milan's patron saint
  '12-08': { it: 'Immacolata', en: 'Immaculate' },
  '12-25': { it: 'Natale', en: 'Christmas' },
  '12-26': { it: 'Santo Stefano', en: 'Saint Stephen\'s' },
};

// Holidays that move with Easter: how many days after Easter Sunday.
const EASTER_HOLIDAYS = [
  { daysAfterEaster: 0, name: { it: 'Pasqua', en: 'Easter' } },
  { daysAfterEaster: 1, name: { it: 'Lunedì dell\'Angelo', en: 'Angel Monday' } },
];

// Easter dates already worked out, one per year (e.g. { 2026: "2026-04-05" }),
// so we don't redo the calculation for every one of the hundreds of rows.
const easterCache = {};

/*
 * holidayName(date) — the name of the holiday on that day, in the current
 * language, or null if it's a normal day.
 * Example: holidayName("2026-12-25") → "Natale" (or "Christmas Day" in English).
 * Called by apps/calendar/js/app.js for every day row it draws.
 */
export function holidayName(date) {
  // 1. Same day every year? date.slice(5) takes "MM-DD" out of "YYYY-MM-DD".
  const fixed = FIXED_HOLIDAYS[date.slice(5)];
  if (fixed) return fixed[lang];

  // 2. A holiday that moves with Easter? Compare with that year's Easter.
  const { year } = parts(date);
  easterCache[year] ??= easterSunday(year); // "??=" = compute only if not saved yet
  for (const holiday of EASTER_HOLIDAYS) {
    if (addDays(easterCache[year], holiday.daysAfterEaster) === date) return holiday.name[lang];
  }

  // 3. A normal day.
  return null;
}
