/*
 * =============================================================================
 * core/js/dates.js — ALL the date maths of 00, on "YYYY-MM-DD" strings
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Every calculation with days (today, adding days, day of the week, week
 *   numbers, Easter, ...) lives here and nowhere else (SPEC.md §3.6).
 *
 * WHY "YYYY-MM-DD" STRINGS AND NOT JAVASCRIPT DATES?
 *   A JavaScript "Date" is really a precise moment in time (e.g. 23:30 in
 *   Italy), and the same moment is a DIFFERENT day in another time zone
 *   (it's already tomorrow in Japan, still today in London). That's a classic
 *   cause of events "jumping" to the wrong day.
 *   A plain string like "2026-01-05" is just a calendar day: no time, no time
 *   zone, it can never jump. The database stores days the same way (a "date"
 *   column). So in 00 a day is ALWAYS such a string.
 *
 * THE ONE TRICK USED BELOW
 *   For maths (e.g. "add 3 days", including across months and leap years) we
 *   let the browser do the counting with Date.UTC(...) and read the result back
 *   with getUTC...(). "UTC" is the world's reference clock, which never changes
 *   for summer time and is the same on every phone, so the count is always
 *   exact. The time of day never matters: only year, month and day go in and
 *   come out.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js (the day list), apps/calendar/js/holidays.js
 *   (Easter), and core/js/i18n.js (to show a day as text, e.g. "lun 5 gen 2026").
 * =============================================================================
 */

/*
 * pad(n) — writes a number with 2 digits: 5 → "05", 12 → "12".
 * Used to build "YYYY-MM-DD" strings.
 */
function pad(n) {
  return String(n).padStart(2, '0');
}

/*
 * makeDate(year, month, day) — builds a day string from three numbers.
 * Example: makeDate(2026, 1, 5) → "2026-01-05". Month 1 = January.
 */
export function makeDate(year, month, day) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/*
 * parts(date) — splits a day string into three numbers.
 * Example: parts("2026-01-05") → { year: 2026, month: 1, day: 5 }.
 */
export function parts(date) {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

/*
 * today() — today's day string, from the PHONE'S OWN calendar (local date).
 * Note: we read year/month/day of the local clock directly. We never use
 * toISOString(), which converts to UTC and, late in the evening or early in
 * the morning, can give yesterday's or tomorrow's date.
 */
export function today() {
  // TEST SWITCH, only on the local test server (localhost), never on the
  // live site: "?today=2026-12-25" in the address makes the app believe that
  // day is today, to check how a given day looks (holidays, colours…).
  // "typeof location" is checked first because the tests (Node) have no page.
  if (typeof location !== 'undefined' && location.hostname === 'localhost') {
    const fake = new URLSearchParams(location.search).get('today');
    if (fake && /^\d{4}-\d{2}-\d{2}$/.test(fake)) return fake;
  }
  const now = new Date();
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  // (getMonth() counts from 0 = January, hence the "+ 1".)
}

/*
 * toUtc(date) — internal helper: turns a day string into a Date at midnight UTC,
 * only so the browser can count days for us (see "THE ONE TRICK" above).
 */
function toUtc(date) {
  const { year, month, day } = parts(date);
  return new Date(Date.UTC(year, month - 1, day));
}

/*
 * fromUtc(d) — internal helper: the opposite of toUtc(), back to a day string.
 */
function fromUtc(d) {
  return makeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/*
 * addDays(date, n) — the day "n" days after "date" (n can be negative: before).
 * Example: addDays("2026-01-30", 3) → "2026-02-02".
 * Date.UTC accepts "impossible" days like 33 January and turns them into the
 * right day of February, which is exactly the counting we want.
 */
export function addDays(date, n) {
  const { year, month, day } = parts(date);
  return fromUtc(new Date(Date.UTC(year, month - 1, day + n)));
}

/*
 * sameDayInYear(date, year) — the same day and month as "date", but in
 * another year. Used for yearly events (birthdays…), docs/calendar.md §3.4.
 * Example: sameDayInYear("1990-05-12", 2027) → "2027-05-12".
 * 29 February only exists in leap years: in the other years it becomes
 * 28 February. To know if "year" is a leap year we ask: is the day after
 * 28 February still in February (the 29th) or already 1 March?
 */
export function sameDayInYear(date, year) {
  const { month, day } = parts(date);
  if (month === 2 && day === 29 && addDays(makeDate(year, 2, 28), 1) !== makeDate(year, 2, 29)) {
    return makeDate(year, 2, 28);
  }
  return makeDate(year, month, day);
}

/*
 * weekday(date) — the day of the week as a number, with weeks starting on
 * MONDAY (docs/calendar.md §3.1): 1 = Monday … 6 = Saturday, 7 = Sunday.
 * (JavaScript itself counts 0 = Sunday … 6 = Saturday, so we convert.)
 */
export function weekday(date) {
  const jsDay = toUtc(date).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

/*
 * isWeekend(date) — true on Saturday and Sunday.
 */
export function isWeekend(date) {
  return weekday(date) >= 6;
}

/*
 * daysBetween(from, to) — how many days from "from" to "to".
 * Example: daysBetween("2026-01-01", "2026-01-05") → 4. Negative if "to" is
 * earlier. 86 400 000 = the number of milliseconds in one day.
 */
export function daysBetween(from, to) {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/*
 * weekNumber(date) — the week of the year (1…53) the day belongs to, the
 * standard European way (ISO 8601): weeks start on Monday, and week 1 is the
 * week that holds the year's first Thursday. So the week's number is decided
 * by its Thursday: we find the Thursday of the same week, then count how
 * many whole weeks have passed since 1 January of THAT Thursday's year.
 * Examples: weekNumber("2026-12-10") → 50; weekNumber("2027-01-01") → 53
 * (a Friday: its Thursday is 31 Dec 2026, so it is the last week of 2026).
 */
export function weekNumber(date) {
  const thursday = addDays(date, 4 - weekday(date));
  const jan1 = makeDate(parts(thursday).year, 1, 1);
  return Math.floor(daysBetween(jan1, thursday) / 7) + 1;
}

/*
 * easterSunday(year) — the date of Easter Sunday in that year, e.g.
 * easterSunday(2026) → "2026-04-05".
 * Easter moves every year (first Sunday after the first full moon of spring).
 * This is the standard "Anonymous Gregorian algorithm" (also called
 * Meeus/Jones/Butcher): a fixed series of divisions that gives the right
 * answer for every year of our calendar. The single letters are just the
 * names the algorithm traditionally uses; you don't need to understand them.
 * Used by apps/calendar/js/holidays.js (Pasqua and Lunedì dell'Angelo).
 */
export function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeDate(year, month, day);
}

/*
 * toDisplayDate(date) — gives core/js/i18n.js a Date it can hand to the
 * browser's date formatter (Intl.DateTimeFormat) to write the day as text.
 * i18n.js formats it with timeZone 'UTC', the same clock used here, so the
 * day shown is always exactly "date".
 */
export function toDisplayDate(date) {
  return toUtc(date);
}
