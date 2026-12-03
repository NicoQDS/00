/*
 * =============================================================================
 * apps/calendar/js/app.js — the logic of the calendar page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Everything that happens on the calendar page (docs/calendar.md).
 *   SO FAR (stage 2, step 2) it:
 *     1. checks you're logged in and allowed to use the calendar
 *        (otherwise you're sent elsewhere, see requirePage() in core/js/supabase.js);
 *     2. builds the ☰ menu;
 *     3. draws the DAY LIST (§3.1): one row per day, with weekends, holidays
 *        and today highlighted, and the 1st of each month marked.
 *        It opens on this week's Monday and adds more days
 *        when you scroll near the top or the bottom;
 *     4. shows each day's NIGHT PLACE (§3.2) as a coloured badge, loaded from
 *        the database, and lets you change it in the DAY SHEET (the panel
 *        that slides up when you tap a day);
 *     4b. shows each day's EVENTS (§3.4) after the date, as text
 *        coloured by owner;
 *        tapping one (or "+ Add event" in the day sheet) opens the event
 *        form (event-form.js);
 *     5. shows the VACATION COUNTER (§3.3) in the top bar: how many days of
 *        the current year have a place that counts as vacation;
 *     6. runs the "Today" button and keeps the year in the top bar up to date;
 *     7. reloads the data when you come back to the app, so you see the
 *        other person's changes (SPEC.md §3.7).
 *     8. lets you DRAG an event to another day (long-press, then drag);
 *     9. SEARCH (search.js): tapping a result jumps to its day (jumpTo());
 *    10. ⚙️ SETTINGS (settings.js): the places; after a change everything is
 *        reloaded (refresh());
 *    11. BACKUP & RESTORE (backup.js), also in Settings, and the reminder
 *        banner.
 *
 * WHO USES IT
 *   Loaded by apps/calendar/index.html. Uses the shared files in core/js/,
 *   plus db.js (the database), event-form.js (the event pop-up),
 *   holidays.js and strings.js from this folder.
 *
 * WORDS USED BELOW
 *   - "DOM": the page as the browser holds it in memory, a tree of elements
 *     (<div>, <li>, ...). Changing the DOM from JavaScript changes the screen.
 *   - A "day string" is a day written as "YYYY-MM-DD" (see core/js/dates.js).
 *   - async / await: some work takes time (asking the database). A function
 *     marked "async" can "await" such work: it pauses there until the answer
 *     arrives, while the rest of the page keeps working.
 * =============================================================================
 */

import { requirePage, isNetworkError } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { showView, renderMenu, el, withRetry, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { today, addDays, isWeekend, weekday, parts, sameDayInYear, makeDate, daysBetween } from '../../../core/js/dates.js';
import {
  loadPlaces, loadDays, saveDayPlace, loadEvents, loadYearlyEvents, saveEvent, loadMyPerson, loadWork, saveWork,
} from './db.js';
import { openEventForm } from './event-form.js';
import { initSearch } from './search.js';
import { initSettings } from './settings.js';
import { initBackup } from './backup.js';
import { holidayName } from './holidays.js';
import './strings.js'; // adds the calendar's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'calendar';

// When the page opens the list starts on this week's Monday: earlier days
// only appear while the "past" switch is on (docs/calendar.md §3.1).
// After a jump to a PAST day (search), this many days before it are drawn…
const DAYS_BEFORE_AT_START = 30;
// …and this many after today (or after the day jumped to).
const DAYS_AFTER_AT_START = 90;
// How many more days are added when you scroll near the bottom (or, with
// the "past" switch on, near the top).
const DAYS_PER_LOAD = 60;
// How far (in pixels) you must pull the list down, at the very top, to
// reload the page.
const PULL_TO_RELOAD = 80;

// The elements of the page we work with (found once, by their id).
const header = document.getElementById('cal-header');
const pageTitle = document.getElementById('page-title');
const todayButton = document.getElementById('btn-today');
const pastButton = document.getElementById('btn-past');
const pullIndicator = document.getElementById('pull-indicator');
const searchButton = document.getElementById('btn-search');
const settingsButton = document.getElementById('btn-settings');
const dayList = document.getElementById('day-list');
const daySheet = document.getElementById('day-sheet');
const daySheetTitle = document.getElementById('day-sheet-title');
const placePicker = document.getElementById('place-picker');
const placeSection = document.getElementById('place-section');
const workPicker = document.getElementById('work-picker');
const workSection = document.getElementById('work-section');
const eventsSection = document.getElementById('events-section');
const sheetEvents = document.getElementById('sheet-events');
const addEventButton = document.getElementById('btn-add-event');
const vacationCounter = document.getElementById('vacation-counter');
const vacationCount = document.getElementById('vacation-count');

// The first and last day currently drawn in the list (day strings).
// They grow outwards as more days are added.
let firstDrawn = null;
let lastDrawn = null;

// Today's day string, worked out once when the page opens.
const TODAY = today();
// The Monday of this week: the first day shown when the page opens.
// weekday() is 1 on Monday … 7 on Sunday, so going back (weekday - 1) days
// from today lands on this week's Monday (0 days back if today is Monday).
const MONDAY = addDays(TODAY, 1 - weekday(TODAY));

// The current calendar year (e.g. "2026") and its first and last day: the
// vacation counter counts the days of this year (docs/calendar.md §3.3).
const YEAR = TODAY.slice(0, 4);
const YEAR_START = `${YEAR}-01-01`;
const YEAR_END = `${YEAR}-12-31`;

// ===========================================================================
// THE DATA, AS LOADED FROM THE DATABASE
// ===========================================================================
//
// A "Map" is a lookup table: give it a key, get back the value saved with it.

// The places, by id: 1 → { id: 1, name: 'ca', color: '#7FD3F7', … }.
// Also kept as a list in their Settings order, for the day sheet.
const places = new Map();
let placeList = [];

// The saved days, by date: '2026-12-05' → { date: '2026-12-05', place_id: 3 }.
// It holds the days drawn on screen AND every day of the current year (for
// the vacation counter). Days with nothing saved are simply not in here.
const days = new Map();

// The loaded events, by id: 7 → { id: 7, date: '2026-12-05', end_date: null,
// time: '20:30:00', emoji: '🍽️', title: 'Cena', owner: 'both', … }.
// It holds both the normal events of the loaded days and ALL the yearly
// events (yearly: true), which show up on the same day of every year.
const events = new Map();

// Where Nico and Cri work, by day and person: '2026-12-05|nico' → 'home'
// (or 'office'). Like "days": a missing entry = nothing set (§3.9).
const work = new Map();

// Who is logged in: 'nico', 'cri', or null (a name the calendar doesn't
// know: then the home / office picker can't be used). Set by start().
let me = null;

/*
 * setPlaces(list) — keeps the places just loaded from the database.
 * Called at the start and on every refresh.
 */
function setPlaces(list) {
  placeList = list;
  places.clear();
  for (const place of list) places.set(place.id, place);
}

/*
 * setDays(from, to, rows) — keeps the days just loaded for the period
 * "from"–"to", and redraws the place badges of those rows.
 * First it forgets what it knew about that period, because a day that's
 * missing from the answer means "nothing saved" (e.g. the other person
 * cleared it).
 */
function setDays(from, to, rows) {
  for (const date of days.keys()) {
    if (date >= from && date <= to) days.delete(date);
  }
  for (const row of rows) days.set(row.date, row);
  for (let date = from; date <= to; date = addDays(date, 1)) drawPlace(date);
  updateVacationCounter();
}

/*
 * setWork(from, to, rows) — like setDays(), for the home / office statuses:
 * forgets what it knew about "from"–"to", keeps the rows just loaded, and
 * redraws the icons of those days.
 */
function setWork(from, to, rows) {
  for (const key of work.keys()) {
    const date = key.slice(0, 10); // '2026-12-05|nico' → '2026-12-05'
    if (date >= from && date <= to) work.delete(key);
  }
  for (const row of rows) work.set(`${row.date}|${row.person}`, row.mode);
  for (let date = from; date <= to; date = addDays(date, 1)) drawWork(date);
}

/*
 * loadRange() — the period to load when the calendar opens or refreshes:
 * from the earliest to the latest of (the days drawn on screen, the whole
 * current year), so both the list and the vacation counter are complete.
 * Returns [from, to] as day strings. (Day strings can be compared like
 * text: "2026-01-01" < "2026-10-31".)
 */
function loadRange() {
  const from = firstDrawn < YEAR_START ? firstDrawn : YEAR_START;
  const to = lastDrawn > YEAR_END ? lastDrawn : YEAR_END;
  return [from, to];
}

/*
 * updateVacationCounter() — counts the days of the current year whose place
 * "counts as vacation" (the is_vacation switch of the place, chosen in
 * Settings: today only 🏖) and shows the number in the top bar.
 * Called after every load (setDays) and after you change a place.
 * While the places haven't loaded (e.g. the first load failed), it stays
 * hidden: a wrong "0" would be worse than no number.
 */
function updateVacationCounter() {
  if (places.size === 0) return;
  let count = 0;
  for (const [date, day] of days) {
    if (date >= YEAR_START && date <= YEAR_END && places.get(day.place_id)?.is_vacation) count += 1;
  }
  vacationCount.textContent = count;
  vacationCounter.setAttribute('aria-label',
    t('cal.vacationDays').replace('{year}', YEAR).replace('{n}', count));
  vacationCounter.hidden = false;
}

/*
 * fetchDays(from, to) — loads the saved days of a period and shows them.
 * withRetry() (core/js/ui.js) keeps trying while there's no connection,
 * showing the "No connection" banner. Any other problem shows a red message.
 * Called for the new days added while scrolling (the rows are drawn at once,
 * the badges appear a moment later).
 */
function fetchDays(from, to) {
  withRetry(() => Promise.all([loadDays(from, to), loadEvents(from, to), loadWork(from, to)]))
    .then(([dayRows, eventRows, workRows]) => {
      setDays(from, to, dayRows);
      setEvents(from, to, eventRows);
      setWork(from, to, workRows);
    })
    .catch(() => showToast(t('errGeneric'), { danger: true }));
}

/*
 * eventEnd(event) — the last day of an event: its end date, or its start
 * date for a one-day event.
 */
function eventEnd(event) {
  return event.end_date ?? event.date;
}

/*
 * eventsOn(date) — the events to show on a day, in the right order
 * (docs/calendar.md §3.4): first the events lasting several days (so they
 * stay on the top line every day); then, within each group, the ones with a
 * time, by time; then the ones without a time, in the order they were
 * created (their id).
 * Times like "09:30:00" sort correctly as text, like day strings.
 */
/*
 * occursOn(event, date) — true if the event shows on that day:
 *   - a yearly event: on the same day and month of its start, in its start
 *     year and every later year (29 Feb → 28 Feb in other years:
 *     sameDayInYear() in core/js/dates.js);
 *   - any other event: on every day from its start to its end.
 */
function occursOn(event, date) {
  if (event.yearly) {
    const { year } = parts(date);
    return year >= parts(event.date).year && sameDayInYear(event.date, year) === date;
  }
  return event.date <= date && date <= eventEnd(event);
}

function eventsOn(date) {
  return [...events.values()]
    .filter((event) => occursOn(event, date))
    .sort((a, b) => {
      // Multi-day first: "a.end_date ? 0 : 1" is 0 for a multi-day event,
      // 1 for a one-day one; if they differ, the smaller one goes first.
      const multiFirst = (a.end_date ? 0 : 1) - (b.end_date ? 0 : 1);
      if (multiFirst !== 0) return multiFirst;
      if (a.time && b.time) return a.time < b.time ? -1 : a.time > b.time ? 1 : a.id - b.id;
      if (a.time) return -1;      // only a has a time: a first
      if (b.time) return 1;       // only b has a time: b first
      return a.id - b.id;         // neither: creation order
    });
}

/*
 * redrawEvents(from, to) — redraws the events on every row from "from" to
 * "to" that is on the page (days outside the drawn list are skipped).
 */
function redrawEvents(from, to) {
  const start = from > firstDrawn ? from : firstDrawn;
  const end = to < lastDrawn ? to : lastDrawn;
  for (let date = start; date <= end; date = addDays(date, 1)) drawEvents(date);
}

/*
 * redrawEventDays(event) — redraws the rows an event shows on: its days, or,
 * for a yearly event, every row on the page (it can be in any year drawn).
 */
function redrawEventDays(event) {
  if (event.yearly) redrawEvents(firstDrawn, lastDrawn);
  else redrawEvents(event.date, eventEnd(event));
}

/*
 * setEvents(from, to, rows) — keeps the normal events just loaded for the
 * period "from"–"to" and redraws the rows they appear on.
 * First it forgets the normal events it knew in that period (one the other
 * person deleted is simply missing from the answer), then keeps the new ones.
 * Yearly events are left alone: setYearlyEvents() looks after them.
 */
function setEvents(from, to, rows) {
  for (const [id, event] of events) {
    if (!event.yearly && event.date <= to && eventEnd(event) >= from) events.delete(id);
  }
  for (const event of rows) events.set(event.id, event);
  redrawEvents(from, to);
}

/*
 * setYearlyEvents(rows) — keeps the yearly events just loaded (all of them),
 * replacing the ones known before, and redraws every row on the page.
 * Called on every refresh (at the start they're simply put in "events").
 */
function setYearlyEvents(rows) {
  for (const [id, event] of events) {
    if (event.yearly) events.delete(id);
  }
  for (const event of rows) events.set(event.id, event);
  redrawEvents(firstDrawn, lastDrawn);
}

// ===========================================================================
// DRAWING THE DAYS
// ===========================================================================

/*
 * The list is one <ul> with one row (<li>) per day. Before it and after it
 * there's an invisible "sentinel" element: when one of them comes close to
 * the screen, more days are added on that side (see watchScrolling()).
 * At the top, only while the "past" switch is on (togglePast()).
 * Before the 1st of every month there's a blue month row ("DIC-2026",
 * monthRow()), which stays stuck at the top while you scroll that month.
 * "list-group-flush" = Bootstrap list without outer borders or rounded corners.
 */
const topSentinel = el('div', { 'aria-hidden': 'true' });
const rowList = el('ul', { className: 'list-group list-group-flush' });
const bottomSentinel = el('div', { 'aria-hidden': 'true' });

/*
 * placeBadge(place) — a small coloured label with a place's name, e.g.
 * "ca" on light blue. Used on the day rows and in the day sheet.
 * The name is shown as saved in Settings, the same in both languages.
 * The colour is data (each place has its own, chosen in Settings), so it's
 * set here from the database; the text colour comes from calendar.css.
 */
function placeBadge(place) {
  const badge = el('span', { className: 'badge place-badge', textContent: place.name });
  badge.style.backgroundColor = place.color;
  return badge;
}

/*
 * drawPlace(date) — puts the right place badge (or none) on a day's row,
 * if that row is on the page. Called whenever the saved data of that day
 * may have changed: after loading, and after you choose a place.
 */
function drawPlace(date) {
  const slot = rowList.querySelector(`[data-date="${date}"] .place-slot`);
  if (!slot) return;
  const place = places.get(days.get(date)?.place_id);
  // replaceChildren() swaps whatever was inside for the new content
  // (or empties it, when there's no place).
  slot.replaceChildren(...(place ? [placeBadge(place)] : []));
}

/*
 * workIcon(person, mode) — the home (pushpin) or office (location pin) icon, in that
 * person's colour (green = Nico, light blue = Cri, calendar.css).
 */
function workIcon(person, mode) {
  return el('i', {
    className: `bi ${mode === 'home' ? 'bi-pin-angle-fill' : 'bi-geo-alt-fill'} work-${person}`,
    'aria-hidden': 'true',
  });
}

/*
 * drawWork(date) — puts the home / office icons on a day's row (at its right
 * end), if that row is on the page: Nico's first, then Cri's, each only if
 * set. Screen readers get it in words ("Nico: Da casa").
 * Called after loading and after you choose in the day sheet.
 */
function drawWork(date) {
  const slot = rowList.querySelector(`[data-date="${date}"] .work-slot`);
  if (!slot) return;
  slot.replaceChildren(...['nico', 'cri'].flatMap((person) => {
    const mode = work.get(`${date}|${person}`);
    if (!mode) return [];
    return [
      workIcon(person, mode),
      el('span', {
        className: 'visually-hidden',
        textContent: `${t(OWNER_NAME[person])}: ${t(mode === 'home' ? 'cal.workHome' : 'cal.workOffice')}`,
      }),
    ];
  }));
}

// The owner's name, read aloud by screen readers before each event (on
// screen the owner is shown by the text colour).
const OWNER_NAME = { nico: 'cal.ownerNico', cri: 'cal.ownerCri', both: 'cal.ownerBoth' };
// The letter on the owner badge of a personal event (shared events have none).
const OWNER_LETTER = { nico: 'N', cri: 'C' };

/*
 * eventChip(event) — one event, as plain coloured text: emoji, then the
 * title (if any) and the time (if any), e.g. "🍽️ · Cena · 20:30", or just
 * "🎂". The text is grey for everyone. A personal event has a small badge
 * BETWEEN the emoji and the text, after a middle dot: "🍽️ · N Cena",
 * with "N" (Nico, green) or "C" (Cri, light blue): class owner-badge in
 * calendar.css. Shared events ("both") have no badge. A hidden label
 * ("visually-hidden", a Bootstrap class) tells screen readers whose it is.
 * It's a real <button> (styled to look like text), so it can be tapped or
 * reached with the keyboard; data-event-id tells listenToTaps() which event
 * it is.
 */
function eventChip(event) {
  const personal = event.owner !== 'both';
  return el('button', {
    type: 'button',
    // is-maybe: a "maybe" event, shown in red (calendar.css).
    className: event.maybe ? 'event-chip is-maybe' : 'event-chip',
    'data-event-id': event.id,
  }, [
    // Screen readers hear the owner (and "maybe", since red alone can't be
    // heard) before the event.
    el('span', {
      className: 'visually-hidden',
      textContent: `${t(OWNER_NAME[event.owner])}${event.maybe ? ` (${t('cal.maybeSr')})` : ''}: `,
    }),
    // First the emoji, in its own <span> so it never gets cut.
    el('span', { className: 'event-emoji', textContent: event.emoji }),
    // Then, for a personal event, a middle dot and the N / C badge
    // ("🍽️ · N Cena"; aria-hidden: screen readers already hear the name above).
    ...(personal ? [el('span', { className: 'event-dot', textContent: '·', 'aria-hidden': 'true' }), el('span', {
      className: `badge owner-badge owner-${event.owner}`,
      textContent: OWNER_LETTER[event.owner],
      'aria-hidden': 'true',
    })] : []),
    // Then the text, in its own <span> so that on the rows it alone is cut
    // with "…" when too long, and the emoji and badge always stay visible.
    // The pieces are joined by middle dots; a shared event (no badge) also
    // has a dot right after the emoji: "🍽️ · Cena · 20:30", while a personal
    // one has the dot and the badge there instead: "🍽️ · N Cena · 20:30".
    el('span', { className: 'event-text' }, [
      [...(personal ? [] : ['']), event.title, event.time?.slice(0, 5)]
        .filter((part) => part !== null && part !== undefined)
        .join(' · '),
    ]),
  ]);
}

/*
 * drawEvents(date) — puts the day's events (in the right order) on its row,
 * after the date, if that row is on the page. Called when rows are drawn,
 * after loading, and after an event is saved or deleted.
 */
function drawEvents(date) {
  const list = rowList.querySelector(`[data-date="${date}"] .event-list`);
  if (list) list.replaceChildren(...eventsOn(date).map(eventChip));
}

/*
 * dayRow(date) — builds the row of one day (an <li>). It shows, on one line:
 *   - at the start, the night place badge (filled in by drawPlace());
 *   - the date, e.g. "lun 5 gen 2026";
 *   - the day's events, as text coloured by owner (filled in by drawEvents());
 *   - on holidays, the holiday's name in small grey letters (with its usual
 *     capitals, e.g. "Sant'Ambrogio");
 * The row gets extra class names that calendar.css uses to colour it:
 * is-weekend (green), is-holiday (light green) and is-today (all its text
 * in magenta).
 * Weekends and holidays are also said in words (the day name, the holiday
 * name). Today is shown by its colour on screen, and screen readers are told
 * "this is today" by aria-current="date" (see step 3).
 * Everything on the row is in small letters: the date already comes that way
 * from formatDate().
 * Tapping the row opens its day sheet (see listenToTaps()).
 */
function dayRow(date) {
  const holiday = holidayName(date);
  const isToday = date === TODAY;

  // 1. The class names: Bootstrap's "list-group-item" plus our highlights.
  const classes = ['list-group-item', 'day-row'];
  if (isWeekend(date)) classes.push('is-weekend');
  if (holiday) classes.push('is-holiday');
  if (isToday) classes.push('is-today');
  if (date < TODAY) classes.push('is-past'); // day strings compare like text

  // 2. Put it all together.
  //    data-date lets other code find the row of a given day
  //    (e.g. the Today button); aria-current="date" tells screen readers
  //    "this is today". tabIndex 0 lets a keyboard reach the row (Tab key),
  //    so it can be opened with Enter too, not only by tapping.
  return el('li', {
    className: classes.join(' '),
    'data-date': date,
    tabIndex: 0,
    ...(isToday ? { 'aria-current': 'date' } : {}),
  }, [
    // One line, from left to right: the empty "slot" where drawPlace() puts
    // the night place badge (first, so the badges line up in a column), the
    // date (in a fixed-width box, "day-date" in calendar.css, so the events
    // after it line up too), the events, the holiday's name (if any), then
    // the home / office icons (drawWork()).
    // "day-line" (calendar.css) keeps it all on one line, shortening a
    // holiday name that doesn't fit with "…".
    el('div', { className: 'day-line' }, [
      // First: the night place badge (filled in by drawPlace()).
      el('span', { className: 'place-slot' }),
      // The date is small and grey ("small text-body-secondary"); on
      // today's row it turns magenta. Only day and weekday ("05 lun"; the
      // day always with 2 digits, taken straight from "2026-01-05"): the
      // month and year are in the month row above. Screen readers, which
      // don't see that row, get the full date from a hidden text instead
      // ("visually-hidden"), and skip the short one (aria-hidden).
      el('span', { className: 'day-date small text-body-secondary' }, [
        el('span', { 'aria-hidden': 'true', textContent: `${date.slice(8)} ${formatDate(date, { weekday: 'short' })}` }),
        el('span', {
          className: 'visually-hidden',
          textContent: formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        }),
      ]),
      // The day's events (filled in by drawEvents()), one per line, stacked
      // under each other (see .event-list in calendar.css). They can be
      // picked up and dragged to another day (makeDraggable()).
      makeDraggable(el('span', { className: 'event-list' })),
      ...(holiday
        ? [el('span', { className: 'holiday-name small text-body-secondary', textContent: holiday })]
        : []),
      // Last, at the right end: where Nico and Cri work (filled in by
      // drawWork()). Tapping there opens the home / office picker.
      el('span', { className: 'work-slot' }),
    ]),
  ]);
}

/*
 * monthRow(date) — the blue row that comes before the 1st of every month
 * ("date" is that 1st). It shows only the month and year, e.g. "DIC-2026".
 * While you scroll it stays stuck at the top of the list, just below the top
 * bar, until the next month's row takes its place ("position: sticky" in
 * calendar.css): so you always see which month you're looking at.
 * It's not a day: no data-date, so taps, drag and drop and the "Today"
 * button ignore it. data-month (e.g. "2026-12") lets updateYear() read the
 * year when this row is the one at the top.
 */
function monthRow(date) {
  const month = formatDate(date, { month: 'short' }).replace('.', '');
  return el('li', {
    className: 'list-group-item month-row',
    'data-month': date.slice(0, 7),
    textContent: `${month}-${date.slice(0, 4)}`,
  });
}

/*
 * yearRow(date) — the magenta row with just the year ("2027"), before
 * January's month row ("date" is 1 January). Unlike the month rows it
 * doesn't stay stuck at the top: it scrolls away with the days.
 * data-month, like the month rows, lets updateYear() read its year.
 */
function yearRow(date) {
  return el('li', {
    className: 'list-group-item year-row',
    'data-month': date.slice(0, 7),
    textContent: date.slice(0, 4),
  });
}

/*
 * addDaysToList(from, to, side) — draws every day from "from" to "to"
 * (both included) and adds them to the list:
 *   side = 'end'   → after the days already there (going into the future);
 *   side = 'start' → before them (going into the past).
 * When adding at the start, the days are added from the LAST to the first,
 * each one at the very top, so they end up in the right order.
 * The rows show what's already known about each day (if anything).
 */
function addDaysToList(from, to, side) {
  // Before the 1st of every month comes its month row (monthRow()), and
  // before 1 January also the year row (yearRow()):
  // "isFirst" = the day string ends with "-01", e.g. "2026-12-01";
  // "isNewYear" = it ends with "-01-01", e.g. "2027-01-01".
  const isFirst = (date) => date.endsWith('-01');
  const isNewYear = (date) => date.endsWith('-01-01');
  if (side === 'end') {
    // An empty list that doesn't start on a 1st (e.g. on this week's Monday)
    // still gets its month row on top, so you can see which month it is.
    if (!rowList.firstElementChild && !isFirst(from)) rowList.append(monthRow(from));
    for (let date = from; date <= to; date = addDays(date, 1)) {
      if (isNewYear(date)) rowList.append(yearRow(date));
      if (isFirst(date)) rowList.append(monthRow(date));
      rowList.append(dayRow(date));
      drawPlace(date);
      drawEvents(date);
      drawWork(date);
    }
  } else {
    // If the list started mid-month, its top row is that extra month row
    // (see above): remove it, the loop below adds the real one on the 1st.
    if (!isFirst(addDays(to, 1))) rowList.firstElementChild?.remove();
    for (let date = to; date >= from; date = addDays(date, -1)) {
      rowList.prepend(dayRow(date));
      // Going backwards, the month row goes on top of its 1st (after it),
      // then the year row on top of January's month row.
      if (isFirst(date)) rowList.prepend(monthRow(date));
      if (isNewYear(date)) rowList.prepend(yearRow(date));
      drawPlace(date);
      drawEvents(date);
      drawWork(date);
    }
    // The new first day is mid-month too: give it its month row on top.
    if (!isFirst(from)) rowList.prepend(monthRow(from));
  }
  // (Comparing day strings with <= and >= works because "YYYY-MM-DD" text
  //  sorts in the same order as the days themselves.)
}

/*
 * loadLater() — adds the next DAYS_PER_LOAD days at the bottom, then loads
 * their saved places from the database.
 * Runs when you scroll near the end of the list.
 */
function loadLater() {
  const from = addDays(lastDrawn, 1);
  const to = addDays(lastDrawn, DAYS_PER_LOAD);
  addDaysToList(from, to, 'end');
  lastDrawn = to;
  fetchDays(from, to);
}

/*
 * loadEarlier() — adds the previous DAYS_PER_LOAD days at the top, then
 * loads their saved places from the database.
 * Runs when you scroll near the top, while the "past" switch is on.
 *
 * Adding rows ABOVE what you're looking at would push it down the screen.
 * To keep it still, we measure how much taller the page became and scroll
 * down by exactly that amount, at once, so you don't notice anything.
 */
function loadEarlier() {
  const heightBefore = document.documentElement.scrollHeight;

  const from = addDays(firstDrawn, -DAYS_PER_LOAD);
  const to = addDays(firstDrawn, -1);
  addDaysToList(from, to, 'start');
  firstDrawn = from;

  // behavior: 'instant' is essential: Bootstrap makes all scrolling glide
  // smoothly, and a gliding correction would visibly run the list forward
  // by itself for half a second.
  window.scrollBy({
    top: document.documentElement.scrollHeight - heightBefore,
    behavior: 'instant',
  });

  fetchDays(from, to);
}

// true while the "past" switch is on (togglePast()).
let pastOn = false;

/*
 * togglePast() — the "past" switch (clock button) in the top bar.
 *   OFF (when the page opens): the list starts on this week's Monday, and
 *       pulling down at the top reloads the page (listenForPull()).
 *   ON: scrolling up (laptop) or dragging the list down (phone) shows
 *       earlier days, DAYS_PER_LOAD at a time.
 * Turning it on adds the first earlier days at once (the top sentinel may
 * already be on screen, and the browser only reports it when it ARRIVES).
 * Turning it off starts the list over on this week's Monday, as when the
 * page opens. aria-pressed tells screen readers whether it's on; "active"
 * is Bootstrap's look for a pressed button.
 */
function togglePast() {
  pastOn = !pastOn;
  pastButton.setAttribute('aria-pressed', String(pastOn));
  pastButton.classList.toggle('active', pastOn);
  if (pastOn) loadEarlier();
  else scrollToToday(false);
}

/*
 * watchScrolling() — adds more days when you scroll near either end (near
 * the top only while the "past" switch is on).
 *
 * It uses an "IntersectionObserver": a browser feature that calls our function
 * whenever a watched element comes into (or near) the visible part of the
 * screen. We watch the two invisible sentinels at the ends of the list.
 * rootMargin '800px' = "tell me already when it's 800 pixels away", so new
 * days are ready before you reach the end and the scrolling never stops.
 */
function watchScrolling() {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue; // it moved away: nothing to do
      if (entry.target === bottomSentinel) loadLater();
      else if (pastOn) loadEarlier();
    }
  }, { rootMargin: '800px 0px' });

  observer.observe(topSentinel);
  observer.observe(bottomSentinel);
}

/*
 * listenForPull() — "pull to reload": when the list is scrolled to the very
 * top and you drag it down by at least PULL_TO_RELOAD pixels, the page
 * reloads (fresh data, and the newest version of the app).
 * Only while the "past" switch is off: when it's on, dragging down scrolls
 * into the past instead.
 * The phone's own pull-to-refresh doesn't exist in an installed app, so we
 * do it ourselves (and switch the browser's own off in calendar.css, so a
 * browser tab doesn't reload twice).
 * While pulling, a round arrow (#pull-indicator) slides down and turns; once
 * it's far enough it turns blue: letting go then reloads.
 * Only touches on the day list count (not on the top bar, the day sheet or
 * pop-ups, which are outside it).
 */
function listenForPull() {
  let startY = null; // where the finger went down (null = not a pull)
  let pulled = 0;    // how far it has been dragged down so far

  dayList.addEventListener('touchstart', (touchEvent) => {
    // Only a drag that starts with the list at the very top is a pull, and
    // not one that starts on an event (that's drag and drop, makeDraggable()).
    const onEvent = touchEvent.target.closest('.event-chip');
    startY = !pastOn && window.scrollY <= 0 && !onEvent ? touchEvent.touches[0].clientY : null;
    pulled = 0;
  }, { passive: true });

  dayList.addEventListener('touchmove', (touchEvent) => {
    if (startY === null) return;
    pulled = Math.max(0, touchEvent.touches[0].clientY - startY);
    const ready = pulled >= PULL_TO_RELOAD;
    pullIndicator.hidden = pulled === 0;
    // Follows the finger (at half speed, at most to the reload point).
    pullIndicator.style.transform =
      `translate(-50%, ${Math.min(pulled, PULL_TO_RELOAD) / 2}px) rotate(${pulled * 3}deg)`;
    pullIndicator.classList.toggle('is-ready', ready);
  }, { passive: true });

  dayList.addEventListener('touchend', () => {
    if (startY !== null && pulled >= PULL_TO_RELOAD) window.location.reload();
    startY = null;
    pullIndicator.hidden = true;
  });
}

// ===========================================================================
// THE DAY SHEET (the panel that slides up when you tap a day)
// ===========================================================================

// The day whose sheet is open (a day string), or null when it's closed.
let openDate = null;

// True while a place (or home / office) is being saved, so a second tap
// can't save twice.
let saving = false;

/*
 * openDaySheet(date, section) — shows the day sheet for that day, with
 * its date (and holiday) as the title, and ONE of three things:
 *   section 'places' → the places to choose from (you tapped the place
 *                      badge's spot on the row);
 *   section 'work'   → home / office / none, for you (you tapped the right
 *                      end of the row);
 *   section 'events' → the day's events and "+ Add event" (you tapped
 *                      anywhere else on the row).
 * The sheet is a Bootstrap "offcanvas" (offcanvas-bottom = it slides up from
 * the bottom; written in apps/calendar/index.html). Bootstrap does the
 * sliding, the dark background, and closing with ✕ or a tap outside it.
 * Called when you tap a day row.
 */
function openDaySheet(date, section) {
  openDate = date;
  placeSection.hidden = section !== 'places';
  workSection.hidden = section !== 'work';
  eventsSection.hidden = section !== 'events';
  const holiday = holidayName(date);
  daySheetTitle.textContent =
    formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    + (holiday ? ` · ${holiday}` : '');
  drawPlacePicker();
  drawWorkPicker();
  drawSheetEvents();
  window.bootstrap.Offcanvas.getOrCreateInstance(daySheet).show();
}

/*
 * drawSheetEvents() — the "Eventi" list in the open day sheet: one button
 * per event of that day (tap to change it), or "Nessun evento".
 */
function drawSheetEvents() {
  const dayEvents = eventsOn(openDate);
  if (dayEvents.length === 0) {
    sheetEvents.replaceChildren(el('div', { className: 'text-body-secondary small', textContent: t('cal.noEvents') }));
    return;
  }
  sheetEvents.replaceChildren(...dayEvents.map((event) => el('button', {
    type: 'button',
    className: 'list-group-item list-group-item-action py-2',
    onclick: () => openEditEvent(event.id),
  }, [eventChip(event)])));
}

// ===========================================================================
// OPENING THE EVENT FORM (the form itself is in event-form.js)
// ===========================================================================

/*
 * eventSaved(oldEvent, saved) — after the form saved an event: keep the new
 * version and redraw the days it was on before and the days it's on now
 * (it may have moved to another date).
 */
function eventSaved(oldEvent, saved) {
  if (oldEvent) {
    events.delete(oldEvent.id);
    redrawEventDays(oldEvent);
  }
  events.set(saved.id, saved);
  redrawEventDays(saved);
}

/*
 * eventDeleted(event) — after the form deleted an event (or found it already
 * gone): forget it and redraw its days.
 */
function eventDeleted(event) {
  events.delete(event.id);
  redrawEventDays(event);
}

/*
 * closeDaySheet() — slides the day sheet away (if it is open).
 * Used after choosing a night place and before opening the event form.
 */
function closeDaySheet() {
  window.bootstrap.Offcanvas.getInstance(daySheet)?.hide();
}

/*
 * openForm(options) — closes the day sheet (if open: a panel and a pop-up
 * on top of each other would fight over the keyboard focus), then opens the
 * event form with these options (see openEventForm in event-form.js).
 */
function openForm(options) {
  closeDaySheet();
  openEventForm({ ...options, onSaved: eventSaved, onDeleted: eventDeleted });
}

/*
 * openNewEvent(date) — the form for a new event on that day. A new event
 * starts as "Both" (you can switch it to Nico or Cri in the form).
 * Called by "+ Add event" in the day sheet.
 */
function openNewEvent(date) {
  openForm({ date, owner: 'both' });
}

/*
 * openEditEvent(id) — the form to change an existing event.
 * Called when you tap an event (on a row or in the day sheet).
 */
function openEditEvent(id) {
  const event = events.get(id);
  if (event) openForm({ event });
}

/*
 * drawChoices(picker, choices, current, onPick) — (re)draws a list of
 * choices in the open day sheet (the places, or home / office): one button
 * per choice ({ id, label }), calling onPick(id) when tapped. The current
 * choice is marked with ✓ and aria-pressed="true" (which tells screen
 * readers "this one is selected").
 * The buttons have data-needs-online, so they're disabled while offline
 * (updateOnlineButtons() in core/js/ui.js), and they're also disabled while
 * a choice is being saved.
 */
function drawChoices(picker, choices, current, onPick) {
  // Which button has the keyboard focus now (-1 = none). Redrawing throws the
  // old buttons away, and the focus would fall back to the page itself, where
  // Escape no longer reaches the sheet (it wouldn't close). See the end.
  const focused = [...picker.children].indexOf(document.activeElement);

  picker.replaceChildren(...choices.map(({ id, label }) => el('button', {
    type: 'button',
    className: 'list-group-item list-group-item-action d-flex align-items-center gap-2 py-3',
    'aria-pressed': String(id === current),
    'data-needs-online': '',
    onclick: () => onPick(id),
  }, [
    label,
    ...(id === current ? [el('i', { className: 'bi bi-check-lg ms-auto', 'aria-hidden': 'true' })] : []),
  ])));

  updateOnlineButtons();
  if (saving) for (const button of picker.querySelectorAll('button')) button.disabled = true;

  // Give the focus back: to the same button, or, if that one is disabled
  // (a disabled button can't hold the focus), to the sheet itself.
  // The sheet stays the "keyboard home" while saving, so after saving we
  // also go back to the button that was tapped (lastPicked).
  if (focused >= 0 || (document.activeElement === daySheet && lastPicked >= 0)) {
    const button = picker.children[focused >= 0 ? focused : lastPicked];
    if (button && !button.disabled) button.focus();
    else daySheet.focus();
    lastPicked = focused >= 0 ? focused : -1;
  }
}

/*
 * drawPlacePicker() — the places in the open day sheet: one button per
 * place (with its coloured badge), then "nessuno" to clear it.
 * Called when the sheet opens, after a choice is saved, and after a refresh.
 */
function drawPlacePicker() {
  const current = days.get(openDate)?.place_id ?? null;
  const choices = [...placeList.map((place) => ({ id: place.id, label: placeBadge(place) })),
    { id: null, label: el('span', { textContent: t('cal.noPlace') }) }];
  drawChoices(placePicker, choices, current, choosePlace);
}

/*
 * drawWorkPicker() — home / office / "nessuno" in the open day sheet, for
 * the person logged in (their icons in their colour). If the calendar
 * doesn't know who you are (me is null), a short note instead.
 * Called when the sheet opens, after a choice is saved, and after a refresh.
 */
function drawWorkPicker() {
  if (!me) {
    workPicker.replaceChildren(el('div', { className: 'text-body-secondary small', textContent: t('cal.workNoPerson') }));
    return;
  }
  const label = (mode, key) => el('span', { className: 'd-flex align-items-center gap-2' },
    [workIcon(me, mode), t(key)]);
  const choices = [
    { id: 'home', label: label('home', 'cal.workHome') },
    { id: 'office', label: label('office', 'cal.workOffice') },
    { id: null, label: el('span', { textContent: t('cal.noPlace') }) },
  ];
  drawChoices(workPicker, choices, work.get(`${openDate}|${me}`) ?? null, chooseWork);
}

// The button whose focus was moved to the sheet while saving (-1 = none).
let lastPicked = -1;

/*
 * choosePlace(placeId) — saves the tapped choice for the open day
 * (a place id, or null for "nessuno"), then shows it.
 *   - While saving, the buttons are disabled (no double saves).
 *   - If it works: the row's badge updates and the day sheet closes (the
 *     choice is done, so there's nothing left to do in it).
 *   - Tapping the place that is already chosen just closes the sheet too.
 *   - If it fails: a red message explains why, nothing changes and the sheet
 *     stays open, so you can simply tap again (SPEC.md §3.7).
 * Called by the buttons of the day sheet.
 */
async function choosePlace(placeId) {
  if (saving) return; // a choice is still being saved: ignore the tap
  const date = openDate;
  const before = days.get(date);
  // Already chosen: nothing to save, just close the sheet.
  if ((before?.place_id ?? null) === placeId) return closeDaySheet();

  // 1. Disable the buttons while the database saves the choice.
  saving = true;
  drawPlacePicker();

  try {
    // 2. Save it (see saveDayPlace() in db.js).
    await saveDayPlace(date, placeId);

    // 3. Remember the new state of the day, exactly as the database now has it:
    //    a day without a place has no row any more.
    if (placeId === null) days.delete(date);
    else days.set(date, { date, place_id: placeId });
    drawPlace(date);
    updateVacationCounter();
    // 3b. Done: close the sheet (only if it still shows this day).
    if (openDate === date) closeDaySheet();
  } catch (error) {
    // 4. It didn't work: say why, in plain words.
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    // 5. Either way, the buttons work again ("finally" = always runs).
    saving = false;
    if (openDate === date) drawPlacePicker();
  }
}

/*
 * chooseWork(mode) — like choosePlace(), for home / office: saves your
 * choice for the open day ('home', 'office', or null for "nessuno"), then
 * shows it on the row and closes the sheet. If it fails: a red message, and
 * the sheet stays open so you can tap again.
 * Called by the home / office buttons of the day sheet.
 */
async function chooseWork(mode) {
  if (saving) return; // a choice is still being saved: ignore the tap
  const date = openDate;
  const key = `${date}|${me}`;
  // Already chosen: nothing to save, just close the sheet.
  if ((work.get(key) ?? null) === mode) return closeDaySheet();

  saving = true;
  drawWorkPicker();
  try {
    await saveWork(date, me, mode);
    // Remember it exactly as the database now has it (none = no row).
    if (mode === null) work.delete(key);
    else work.set(key, mode);
    drawWork(date);
    if (openDate === date) closeDaySheet();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    saving = false;
    if (openDate === date) drawWorkPicker();
  }
}

/*
 * listenToTaps() — opens a day's sheet when you tap its row (or press Enter
 * or Space on it with a keyboard), and the event form when you tap an
 * event.
 * Instead of giving every one of the hundreds of rows its own listener, one
 * listener on the whole list finds which row was tapped (closest('[data-date]')).
 * This also works for rows added later while scrolling.
 */
function listenToTaps() {
  rowList.addEventListener('click', (event) => {
    // Letting go of a dragged event is not a tap: ignore it.
    if (justDragged) return;
    // A tap on an event opens that event; a tap anywhere else on the row
    // opens the day sheet.
    const chip = event.target.closest('.event-chip');
    if (chip) {
      openEditEvent(Number(chip.dataset.eventId));
      return;
    }
    // A tap on the place badge's spot opens the sheet with ONLY the places
    // to choose from; on the home / office spot, only home / office;
    // anywhere else on the row, only the day's events.
    // The place spot is everything left of the date (the badge, the margin
    // before it and the space after it, the whole height of the row), and
    // the home / office spot everything from its icons to the right edge, so
    // both are easy to hit with a finger even on days with nothing set.
    const row = event.target.closest('[data-date]');
    if (!row) return;
    const dateLeft = row.querySelector('.day-date').getBoundingClientRect().left;
    const workLeft = row.querySelector('.work-slot').getBoundingClientRect().left;
    let section = 'events';
    if (event.clientX < dateLeft) section = 'places';
    else if (event.clientX >= workLeft) section = 'work';
    openDaySheet(row.dataset.date, section);
  });
  rowList.addEventListener('keydown', (event) => {
    // Enter / Space on an event button already "clicks" it (handled above).
    if (event.target.closest('.event-chip')) return;
    // With a keyboard: Enter = the day's events, P = the places,
    // W = home / office ("work").
    const row = event.target.closest('[data-date]');
    const section = { Enter: 'events', ' ': 'events', p: 'places', w: 'work' }[event.key];
    if (row && section) {
      event.preventDefault(); // stop Space from scrolling the page
      openDaySheet(row.dataset.date, section);
    }
  });
  // "+ Add event" in the day sheet.
  addEventButton.addEventListener('click', () => openNewEvent(openDate));
  // When the sheet has finished closing, forget which day it was for.
  daySheet.addEventListener('hidden.bs.offcanvas', () => { openDate = null; });
}

// ===========================================================================
// DRAG AND DROP (docs/calendar.md §3.4, "Moving an event to another day")
// ===========================================================================

/*
 * HOW IT WORKS
 *   SortableJS (a library, loaded by index.html as window.Sortable) lets you
 *   pick up an element with the finger or the mouse and move it around.
 *   It's made for re-ordering lists, but here we only borrow the "pick up
 *   and drag" part:
 *     - every row's event list is a Sortable (makeDraggable());
 *     - nothing can actually be dropped INTO a list ("put: false", "sort:
 *       false"), so when you let go the event jumps back by itself;
 *     - at that moment (onEnd) we look at which day row is under your finger
 *       and move the event there in the database (moveEvent()). Then the rows
 *       are redrawn from the data, as after any other change.
 */

// True for a moment after letting go of a dragged event: the browser may
// also send a "click" then, which must not open the event form.
let justDragged = false;

/*
 * makeDraggable(list) — turns one row's event list into a Sortable, and
 * gives the list back (so dayRow() can use it directly). The options:
 *   draggable  — what can be picked up: the events (".event-chip");
 *   delay      — hold for 300 ms (0.3 s) before it's picked up: a long-press.
 *                A short tap still opens the event, and…
 *   touchStartThreshold — …if the finger moves more than 5 pixels before the
 *                0.3 s are over, it's a normal swipe: the list scrolls;
 *   forceFallback — Sortable draws the dragged copy itself (instead of the
 *                browser), so finger and mouse behave the same, and we
 *                always know where the pointer is when you let go;
 *   fallbackOnBody — that copy lives on the page itself, so it's never cut
 *                off by its row's edges;
 *   scroll     — dragging near the top or bottom edge scrolls the list
 *                (scrollSensitivity = how close, in pixels; scrollSpeed =
 *                how fast).
 */
function makeDraggable(list) {
  new window.Sortable(list, {
    group: { name: 'events', pull: true, put: false },
    sort: false,
    draggable: '.event-chip',
    delay: 300,
    touchStartThreshold: 5,
    forceFallback: true,
    fallbackOnBody: true,
    scroll: true,
    scrollSensitivity: 60,
    scrollSpeed: 15,
    onEnd: dropped,
  });
  return list;
}

/*
 * dropped(sortableEvent) — runs when you let go of a dragged event.
 * Finds the day row under the finger / mouse: document.elementFromPoint(x, y)
 * gives the element at that spot on screen. For a finger the spot is in
 * "changedTouches" (the finger that just left the screen), for a mouse it's
 * on the event itself.
 */
function dropped(sortableEvent) {
  justDragged = true;
  setTimeout(() => { // right after the possible "click"
    justDragged = false;
    // SortableJS (with forceFallback) swallows the NEXT click anywhere on the
    // page after a drag, to stop it opening things. When letting go makes no
    // click (dropped on another row), that next click would be the "Annulla"
    // tap. justDragged above already does that job, so we "use up" Sortable's
    // swallowed click now with a fake click on the page itself (no button
    // listens to it).
    document.dispatchEvent(new MouseEvent('click'));
  }, 0);
  const pointer = sortableEvent.originalEvent?.changedTouches?.[0] ?? sortableEvent.originalEvent;
  if (!pointer || pointer.clientX === undefined) return;
  const row = document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest('#day-list [data-date]');
  const fromRow = sortableEvent.from.closest('[data-date]');
  if (!row || !fromRow) return; // let go outside the list: nothing happens
  moveEvent(Number(sortableEvent.item.dataset.eventId), fromRow.dataset.date, row.dataset.date);
}

/*
 * movedDates(event, fromDate, toDate) — the event's new { date, end_date }
 * after dragging it from the row of "fromDate" to the row of "toDate":
 *   - normal and multi-day events move by the same number of days, start and
 *     end together, so they keep their length (you can pick up a multi-day
 *     event on any of its days);
 *   - a yearly event gets the new day and month, but keeps its start year,
 *     so it still shows in every year it showed before. Only exception:
 *     29 February in a start year that has no 29 February: then the start
 *     year goes back to the previous leap year (at most 7 years earlier).
 */
function movedDates(event, fromDate, toDate) {
  if (event.yearly) {
    const { month, day } = parts(toDate);
    let { year } = parts(event.date);
    while (sameDayInYear(makeDate(year, month, day), year) !== makeDate(year, month, day)) year -= 1;
    return { date: makeDate(year, month, day), end_date: null };
  }
  const shift = daysBetween(fromDate, toDate);
  return {
    date: addDays(event.date, shift),
    end_date: event.end_date ? addDays(event.end_date, shift) : null,
  };
}

/*
 * moveEvent(id, fromDate, toDate) — moves an event dragged from one day's
 * row to another's, then shows "Spostato a lun 5 gen — Annulla".
 * Dropping it on the same day does nothing.
 * "Annulla" moves it back to where it was (saving again).
 */
async function moveEvent(id, fromDate, toDate) {
  const event = events.get(id);
  if (!event || fromDate === toDate) return;
  if (!(await saveMove(event, movedDates(event, fromDate, toDate)))) return;
  const when = formatDate(toDate, { weekday: 'short', day: 'numeric', month: 'short' });
  showToast(t('cal.moved').replace('{date}', when), {
    actionLabel: t('cal.undo'),
    onAction: () => {
      const now = events.get(id);
      if (now) saveMove(now, { date: event.date, end_date: event.end_date });
    },
  });
}

/*
 * saveMove(event, dates) — saves the event's new { date, end_date }.
 * The event is shown on its new day AT ONCE (no waiting for the database);
 * then:
 *   - saved → keep exactly what the database stored;
 *   - the other person deleted it meanwhile → remove it, "This event no
 *     longer exists" (docs/calendar.md §3.8);
 *   - any other problem → put it back where it was, and show the error.
 * Gives back true if it was saved.
 */
async function saveMove(event, dates) {
  const moved = { ...event, ...dates };
  eventSaved(event, moved);
  try {
    eventSaved(moved, await saveEvent(dates, event.id));
    return true;
  } catch (error) {
    if (error?.code === 'gone') {
      eventDeleted(moved);
      showToast(t('cal.eventGone'), { danger: true });
    } else {
      eventSaved(moved, event);
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    }
    return false;
  }
}

// ===========================================================================
// REFRESHING (to see the other person's changes)
// ===========================================================================

/*
 * refresh() — loads the places, every drawn day and the whole current year
 * again, with their events, and redraws them (badges, events and vacation
 * counter).
 * Runs when you come back to the app (it becomes visible again), as the spec
 * asks: no live updates, but fresh data each time you look (SPEC.md §6).
 */
async function refresh() {
  const [from, to] = loadRange();
  try {
    const [placeRows, dayRows, eventRows, yearlyRows, workRows] = await withRetry(() =>
      Promise.all([loadPlaces(), loadDays(from, to), loadEvents(from, to), loadYearlyEvents(),
        loadWork(from, to)]));
    setPlaces(placeRows);
    setDays(from, to, dayRows);
    setEvents(from, to, eventRows);
    setYearlyEvents(yearlyRows);
    setWork(from, to, workRows);
    if (openDate && !saving) {
      drawPlacePicker();
      drawWorkPicker();
      drawSheetEvents();
    }
  } catch {
    showToast(t('errGeneric'), { danger: true });
  }
}

/*
 * listenForReturn() — calls refresh() whenever the page becomes visible
 * again (you switch back to the app, or unlock the phone).
 * "visibilitychange" is the browser's event for "shown / hidden".
 */
function listenForReturn() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
}

// ===========================================================================
// THE TOP BAR: HEIGHT, YEAR AND THE "TODAY" BUTTON
// ===========================================================================

/*
 * measureHeader() — tells calendar.css how tall the top bar is (the CSS
 * variable --cal-header-h), so "Today" stops with today's row just below it.
 * Runs at the start and whenever the window changes size (e.g. the phone is
 * turned sideways).
 */
function measureHeader() {
  // getBoundingClientRect() = its size as drawn on screen (including the
  // "zoom" in calendar.css, which offsetHeight would leave out).
  document.documentElement.style.setProperty('--cal-header-h', `${header.getBoundingClientRect().height}px`);
}

/*
 * updateYear() — shows in the top bar the year of the days you're looking at.
 * How: it asks the browser which element is on screen just below the top bar
 * (document.elementFromPoint), then finds the day row it
 * belongs to (closest('[data-date]')) and takes the year from its date.
 * Runs at the start and while you scroll.
 */
function updateYear() {
  const y = header.offsetHeight + 20; // a little below the top bar
  // (a day row has data-date "2026-12-05", a month row data-month "2026-12":
  // both start with the year)
  const row = document.elementFromPoint(window.innerWidth / 2, y)?.closest('[data-date], [data-month]');
  if (row) pageTitle.textContent = (row.dataset.date ?? row.dataset.month).slice(0, 4);
  // ("?." = "only if there is one": if nothing is found, nothing happens.)
}

/*
 * scrollToToday(smooth) — scrolls the list so the MONDAY OF THIS WEEK is the
 * first row at the top (just below the top bar; see scroll-margin-top in
 * calendar.css). So you always see the whole current week, with today a few
 * rows down (or at the top, on a Monday).
 * smooth = true makes it glide instead of jumping.
 * Used when the page opens, and by the "Today" button.
 */
function scrollToToday(smooth) {
  // With the "past" switch off, days before this week (e.g. after a search
  // for a past day) are hidden again: the list starts over on this week's
  // Monday, as when the page opens.
  if (!pastOn && firstDrawn < MONDAY) restartList(MONDAY, addDays(TODAY, DAYS_AFTER_AT_START));
  showDay(MONDAY, smooth);
}

/*
 * restartList(from, to) — throws the drawn days away and draws only the
 * days from "from" to "to", then loads their places from the database.
 */
function restartList(from, to) {
  rowList.replaceChildren();
  firstDrawn = from;
  lastDrawn = to;
  addDaysToList(from, to, 'end');
  fetchDays(from, to);
}

/*
 * showDay(date, smooth) — scrolls the list so that day is the first row at
 * the top, and gives back its row.
 * If that day isn't drawn yet (e.g. a search result years ago), the list is
 * started again around it (DAYS_BEFORE_AT_START before, DAYS_AFTER_AT_START
 * after) instead of drawing every day in between, which could be thousands
 * of rows. With the "past" switch off, days before this week's Monday are
 * only drawn when the day itself is in the past (you asked for it);
 * otherwise the list starts no earlier than that Monday. Scrolling then adds
 * more days as usual.
 * Used by the "Today" button and by search.
 */
function showDay(date, smooth) {
  if (date < firstDrawn || date > lastDrawn) {
    const before = addDays(date, -DAYS_BEFORE_AT_START);
    // (Day strings compare correctly as text: "earlier" = smaller.)
    const from = pastOn || date < MONDAY || before > MONDAY ? before : MONDAY;
    restartList(from, addDays(date, DAYS_AFTER_AT_START));
    smooth = false; // a whole new list: jump, don't glide
  }
  const row = rowList.querySelector(`[data-date="${date}"]`);
  row.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
  return row;
}

/*
 * jumpTo(date) — after tapping a search result: shows that day and makes
 * its row flash for a moment (class is-found, calendar.css), so you see
 * which day it is.
 * Removing the class and reading offsetWidth in between restarts the flash
 * if the same row is found twice in a row (the browser would otherwise
 * think nothing changed).
 */
function jumpTo(date) {
  const row = showDay(date, true);
  row.classList.remove('is-found');
  void row.offsetWidth;
  row.classList.add('is-found');
}

/*
 * listenToScroll() — calls updateYear() while you scroll.
 * Scrolling fires very many events per second; requestAnimationFrame()
 * runs our update at most once per screen refresh, which is plenty and keeps
 * scrolling smooth. { passive: true } promises the browser we won't block the
 * scrolling, which also helps it stay smooth.
 */
function listenToScroll() {
  let waiting = false;
  window.addEventListener('scroll', () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      updateYear();
      waiting = false;
    });
  }, { passive: true });
}

// ===========================================================================
// START
// ===========================================================================

/*
 * start() — runs once when the page opens.
 */
async function start() {
  // 1. Texts in the chosen language. Until the days are drawn, the top bar
  //    shows the app's name ("Calendario"); then it shows the year.
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  pageTitle.textContent = app.name[lang];
  document.title = `${app.name[lang]} · 00`;

  // 2. The access check. If you may not be here, the browser moves to another
  //    page and the lines below never run. Meanwhile the ghost rows show.
  const { apps } = await requirePage(APP_ID);

  // 3. Build the ☰ menu (with the apps you may use).
  renderMenu(APP_ID, apps);

  // 4. Load the places and the saved days around today and of the whole
  //    current year (loadRange). The ghost rows stay until they arrive; with
  //    no connection, withRetry() shows the banner and keeps trying
  //    (Promise.all = do both at the same time, wait for both).
  firstDrawn = MONDAY;
  lastDrawn = addDays(TODAY, DAYS_AFTER_AT_START);
  const [loadFrom, loadTo] = loadRange();
  let dayRows = [];
  let eventRows = [];
  let workRows = [];
  try {
    // (the yearly events, all of them, come with the normal ones; and who
    // is logged in, for the home / office picker)
    const [placeRows, loadedDays, loadedEvents, yearlyRows, loadedWork, myPerson] = await withRetry(() =>
      Promise.all([loadPlaces(), loadDays(loadFrom, loadTo), loadEvents(loadFrom, loadTo),
        loadYearlyEvents(), loadWork(loadFrom, loadTo), loadMyPerson()]));
    setPlaces(placeRows);
    dayRows = loadedDays;
    eventRows = [...loadedEvents, ...yearlyRows];
    workRows = loadedWork;
    me = myPerson;
  } catch {
    // Not a connection problem (e.g. the database refused): show the days
    // anyway, without places, and say something went wrong.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Draw the first days (the list sits between the two sentinels).
  dayList.append(topSentinel, rowList, bottomSentinel);
  for (const row of dayRows) days.set(row.date, row);
  for (const event of eventRows) events.set(event.id, event);
  for (const row of workRows) work.set(`${row.date}|${row.person}`, row.mode);
  addDaysToList(firstDrawn, lastDrawn, 'end');

  updateVacationCounter();

  // 6. Show the list (instead of the ghost rows) and jump to this week.
  showView('view-ready');
  measureHeader();
  window.addEventListener('resize', measureHeader);
  scrollToToday(false);
  updateYear();

  // 7. From now on: more days while scrolling, the year follows the scroll,
  //    taps open the day sheet, data refreshes when you come back, pulling
  //    down at the top reloads, and the "Today" and "past" buttons work.
  watchScrolling();
  listenToScroll();
  listenToTaps();
  listenForReturn();
  listenForPull();
  todayButton.hidden = false;
  todayButton.addEventListener('click', () => scrollToToday(true));
  pastButton.hidden = false;
  pastButton.addEventListener('click', togglePast);
  initSearch({ eventChip, onPick: jumpTo });
  searchButton.hidden = false;
  initSettings({ getPlaces: () => placeList, placeBadge, onChanged: refresh });
  settingsButton.hidden = false;
  initBackup({ onChanged: refresh });
}

start();
