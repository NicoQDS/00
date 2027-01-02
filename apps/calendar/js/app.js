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
 *        It opens on today and adds more days
 *        when you scroll near the top or the bottom;
 *     4. shows each day's NIGHT PLACE (§3.2) as a coloured badge, loaded from
 *        the database, and lets you change it in the DAY SHEET (the panel
 *        that slides up when you tap a day);
 *     4b. shows each day's EVENTS (§3.4) after the date, as text
 *        coloured by owner;
 *        tapping one (or "+ Add event" in the day sheet) opens the event
 *        form (event-form.js);
 *     6. runs the "Today" button;
 *     7. reloads the data when you come back to the app, so you see the
 *        other person's changes (SPEC.md §3.7).
 *     8. lets you DRAG an event to another day (long-press, then drag);
 *     9. SEARCH (search.js): tapping a result jumps to its day (jumpTo());
 *    10. ⚙️ SETTINGS: only the BACKUP & RESTORE (backup.js) and the reminder
 *        banner. The night places are fixed (no settings for them).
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
import { showView, renderMenu, el, withRetry, showNotice, showToast, updateOnlineButtons, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { today, addDays, isWeekend, weekday, weekNumber, parts, sameDayInYear, makeDate, daysBetween } from '../../../core/js/dates.js';
import {
  loadPlaces, loadDays, saveDayPlace, saveDayNote, loadEvents, loadYearlyEvents, saveEvent, loadMyPerson, loadWork, saveWork,
} from './db.js';
import { openEventForm } from './event-form.js';
import { initSearch } from './search.js';
import { initBackup } from './backup.js';
import { initGarbage } from './garbage.js';
import { holidayName } from './holidays.js';
import './strings.js'; // adds the calendar's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'calendar';

// When the page opens the list starts on today: earlier days
// only appear while the "past" switch is on (docs/calendar.md §3.1).
// After a jump to a PAST day (search), this many days before it are drawn…
const DAYS_BEFORE_AT_START = 30;
// …and this many after today (or after the day jumped to).
const DAYS_AFTER_AT_START = 40;
// How many more days are added when you scroll near the bottom (or, with
// the "past" switch on, near the top).
const DAYS_PER_LOAD = 60;
// How far (in pixels) you must pull the list down, at the very top, to
// reload the page.
const PULL_TO_RELOAD = 80;

// The elements of the page we work with (found once, by their id).
const header = document.getElementById('cal-header');
const todayButton = document.getElementById('btn-today');
const pastButton = document.getElementById('btn-past');
const filterButton = document.getElementById('btn-filter'); // shows only my + shared events
const pullIndicator = document.getElementById('pull-indicator');
const moreButton = document.getElementById('btn-more'); // bottom-bar box around past, today, filter
const dayList = document.getElementById('day-list');
const daySheet = document.getElementById('day-sheet');
const daySheetTitle = document.getElementById('day-sheet-title');
const placePicker = document.getElementById('place-picker');
const placeSection = document.getElementById('place-section');
const workPicker = document.getElementById('work-picker');
const workSection = document.getElementById('work-section');
const eventsSection = document.getElementById('events-section');
const noteSection = document.getElementById('note-section');
const noteForm = noteSection;   // the section IS the form
const noteInput = document.getElementById('note-input');
const sheetEvents = document.getElementById('sheet-events');
const addEventButton = document.getElementById('btn-add-event');
const addBirthdayButton = document.getElementById('btn-add-birthday');

// The first and last day currently drawn in the list (day strings).
// They grow outwards as more days are added.
let firstDrawn = null;
let lastDrawn = null;

// Today's day string, worked out once when the page opens.
const TODAY = today();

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
// It holds only the days drawn on screen (loaded as you scroll). Days with
// nothing saved are simply not in here.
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
 * The night places are FIXED: only Cartabbia (ca), Boffalora (bo),
 * Vacanza (vac or afk) and "-" are offered in the day sheet's menu. Any
 * other row in the database table is left out of the menu, so a stray or
 * duplicated row can't show up there. ("places" still keeps every row, so
 * a day already saved with another place still shows its badge.)
 */
function setPlaces(list) {
  placeList = list.filter((place) => {
    const key = place.name.trim().toLowerCase();
    return key === '-' || key in PLACE_NAME_KEY;   // PLACE_NAME_KEY: the names of ca, bo, vac, afk
  });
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
 * only the days drawn on screen (no more: the app never reads a whole year
 * at the start). Returns [from, to] as day strings.
 */
function loadRange() {
  return [firstDrawn, lastDrawn];
}

/*
 * fetchDays(from, to) — loads the saved days of a period and shows them.
 * withRetry() (core/js/ui.js) keeps trying while there's no connection,
 * showing the "No connection" banner. Any other problem shows a red message.
 * Called for the new days added while scrolling (the rows are drawn at once,
 * the badges appear a moment later).
 * Gives back a promise that is done once the days have been redrawn.
 */
function fetchDays(from, to) {
  return withRetry(() => Promise.all([loadDays(from, to), loadEvents(from, to), loadWork(from, to)]))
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
 * stay on the top line every day); then, within each group, the ones
 * without a time, in the order they were created (their id); then the ones
 * with a time, by time.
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
    // While the filter switch is on (toggleFilter()), only my own events and
    // the shared ones ("both") are kept: the other person's are hidden.
    .filter((event) => !filterOn || event.owner === 'both' || event.owner === me)
    // The filter hides the birthdays too (they are always "both").
    .filter((event) => !filterOn || !event.birthday)
    .sort((a, b) => {
      // Birthdays always last in their day: "a.birthday ? 1 : 0" is 1 for
      // a birthday, 0 for anything else; if they differ, 0 goes first.
      const birthdayLast = (a.birthday ? 1 : 0) - (b.birthday ? 1 : 0);
      if (birthdayLast !== 0) return birthdayLast;
      // Multi-day first: "a.end_date ? 0 : 1" is 0 for a multi-day event,
      // 1 for a one-day one; if they differ, the smaller one goes first.
      const multiFirst = (a.end_date ? 0 : 1) - (b.end_date ? 0 : 1);
      if (multiFirst !== 0) return multiFirst;
      if (a.time && b.time) return a.time < b.time ? -1 : a.time > b.time ? 1 : a.id - b.id;
      if (a.time) return 1;       // only a has a time: b (no time) first
      if (b.time) return -1;      // only b has a time: a (no time) first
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
 * "list-group-flush" = Bootstrap list without outer borders or rounded corners.
 */
const topSentinel = el('div', { 'aria-hidden': 'true' });
const rowList = el('ul', { className: 'list-group list-group-flush' });
const bottomSentinel = el('div', { 'aria-hidden': 'true' });

/*
 * placeBadge(place) — a small coloured label with a place's name, e.g.
 * "ca" on light blue. Used on the day rows and in the day sheet.
 * The name is shown as saved in the database, the same in both languages.
 * The places are fixed (no Settings for them). CA and BO have fixed colours
 * from core/css/base.css (--color-place-ca / --color-place-bo), the same for
 * everyone; any other place (e.g. vacation) keeps its colour from the
 * database. The text colour comes from calendar.css.
 */
// The place "-" (no place) is a filled pin in black at 60% opacity (#00000099).
const PLACE_COLOR = { ca: 'var(--color-place-ca)', bo: 'var(--color-place-bo)', '-': '#00000099' };
function placeBadge(place) {
  const badge = el('span', { className: 'badge place-badge', textContent: place.name });
  const key = place.name.trim().toLowerCase();
  // The colour goes in "--place-color": calendar.css uses it as the
  // background of text badges and to paint the pin. "-" is grey (PLACE_COLOR).
  badge.style.setProperty('--place-color', PLACE_COLOR[key] ?? place.color);
  // CA and BO (our two homes), "-" (no place, in grey) and vacation places
  // (is_vacation in the database, e.g. "afk") are drawn as a location pin
  // instead of a circle (.place-home in calendar.css), each in its own colour.
  if (key === 'ca' || key === 'bo' || key === '-' || place.is_vacation) badge.classList.add('place-home');
  return badge;
}

/*
 * drawPlace(date) — puts the right place badge (or none) on a day's row,
 * if that row is on the page. Called whenever the saved data of that day
 * may have changed: after loading, and after you choose a place.
 */
/*
 * isAwayDay(date) — true when that day's night place is a vacation place
 * (is_vacation in the database, e.g. "afk").
 */
function isAwayDay(date) {
  return Boolean(places.get(days.get(date)?.place_id)?.is_vacation);
}

function drawPlace(date) {
  const row = rowList.querySelector(`[data-date="${date}"]`);
  const slot = row?.querySelector('.place-slot');
  if (!slot) return;
  const place = places.get(days.get(date)?.place_id);
  // AWAY NIGHT (a vacation place, e.g. "afk"): the whole row is painted in
  // that place's colour (lighter background, date text; calendar.css,
  // .day-row.is-away). The colour goes in "--away-color" on the row.
  const away = Boolean(place?.is_vacation);
  row.classList.toggle('is-away', away);
  if (away) row.style.setProperty('--away-color', place.color);
  else row.style.removeProperty('--away-color');
  // A vacation day has its own icon (instead of home / office) and text:
  // redraw both, as the place may just have become, or stopped being, a vacation.
  drawWork(date);
  drawNote(date);
  // replaceChildren() swaps whatever was inside for the new content
  // (or empties it, when there's no place).
  slot.replaceChildren(...(place ? [rowBadge(place)] : []));
}

/*
 * rowBadge(place) — the badge for the day rows: only the colour, no text.
 * The name is kept as a hidden label (read out by screen readers) and as a
 * tooltip. The day sheet's place picker shows the same circle followed by
 * the place's full name (placeName()), so you can tell them apart there.
 */
function rowBadge(place) {
  const badge = placeBadge(place);
  badge.textContent = '';
  badge.setAttribute('aria-label', place.name);
  badge.title = place.name;
  return badge;
}

/*
 * placeName(place) — the place's full name for the day sheet's picker:
 * "Cartabbia" for CA, "Boffalora" for BO, "Vacanza" / "Vacation" for VAC
 * (or AFK). The texts are in strings.js. A place not listed here shows its
 * name as saved in the database.
 */
const PLACE_NAME_KEY = { ca: 'cal.placeCa', bo: 'cal.placeBo', vac: 'cal.placeVac', afk: 'cal.placeVac' };
function placeName(place) {
  const key = PLACE_NAME_KEY[place.name.trim().toLowerCase()];
  return key ? t(key) : place.name;
}

// For each work mode (saved in cal_work.mode): its icon class and its name
// (strings.js). 'trip' = "in trasferta" (away for work), drawn by the
// .icon-trip picture in calendar.css.
const WORK_MODES = {
  home: { icon: 'bi-pin-angle-fill', label: 'cal.workHome' },
  office: { icon: 'bi-lock-fill', label: 'cal.workOffice' },
  trip: { icon: 'icon-trip', label: 'cal.workTrip' },
};

/*
 * workIcon(person, mode) — the home (pushpin), office (padlock) or trip
 * (plane taking off) icon, in that person's colour (green = Nico,
 * light blue = Cri, calendar.css).
 */
function workIcon(person, mode) {
  return el('i', {
    className: `bi ${WORK_MODES[mode].icon} work-${person}`,
    'aria-hidden': 'true',
  });
}

/*
 * drawWork(date) — puts the home / office icons on a day's row (at its right
 * end), if that row is on the page: Nico's first, then Cri's. Each person
 * has a fixed place: if one is not set, a "+" circle in their colour
 * keeps it, so Nico's icons line up from day to day.
 * Screen readers get it in words ("Nico: Da casa").
 * Called after loading and after you choose in the day sheet.
 */
function drawWork(date) {
  const slot = rowList.querySelector(`[data-date="${date}"] .work-slot`);
  if (!slot) return;
  // VACATION days: no home / office icons. Until the day has its text,
  // ONE "+" circle in the vacation colour (--away-color, calendar.css
  // .away-plus): tapping it (the status area) opens the day sheet, where the
  // text can be written. Once written, no circle: tapping the text changes it.
  // Also on weekends. NOT on holidays: the holiday name is shown there
  // instead of the text (drawNote()), so no circle either.
  if (isAwayDay(date)) {
    slot.replaceChildren(...(days.get(date)?.note || holidayName(date)
      ? []
      : [el('i', { className: 'bi bi-plus-circle away-plus', 'aria-hidden': 'true' })]));
    return;
  }
  // On weekends and holidays nobody works: no home / office icons (nor "+" circles).
  if (isWeekend(date) || holidayName(date)) { slot.replaceChildren(); return; }
  slot.replaceChildren(...['nico', 'cri'].flatMap((person) => {
    const mode = work.get(`${date}|${person}`);
    // Nothing set: a circle with a "+" (Bootstrap Icons
    // "plus-circle") in the person's colour, the same size as the home / office / trip icons.
    if (!mode) return [el('i', { className: `bi bi-plus-circle work-${person}`, 'aria-hidden': 'true' })];
    return [
      workIcon(person, mode),
      el('span', {
        className: 'visually-hidden',
        textContent: `${t(OWNER_NAME[person])}: ${t(WORK_MODES[mode].label)}`,
      }),
    ];
  }));
}

/*
 * drawNote(date) — writes the holiday name and, on a vacation day, the
 * day's text (e.g. "Parigi") in the row's holiday column, like the holiday
 * name (the text in the same colour as the date). On a holiday only the
 * holiday name. Nothing
 * (and the column takes no space, calendar.css) when neither.
 */
function drawNote(date) {
  const span = rowList.querySelector(`[data-date="${date}"] .holiday-name`);
  if (!span) return;
  const holiday = holidayName(date);
  // On a holiday only the holiday name: a vacation text is not shown.
  const note = isAwayDay(date) && !holiday ? days.get(date)?.note : null;
  // The text in its own <span class="away-note">: it has its own colour
  // (calendar.css), and tapping it opens the sheet to change it (listenToTaps()).
  span.replaceChildren(holiday
    ? holiday
    : note ? el('span', { className: 'away-note', textContent: note }) : '');
}

// The owner's name, read aloud by screen readers before each event (on
// screen the owner is shown by the text colour).
const OWNER_NAME = { nico: 'cal.ownerNico', cri: 'cal.ownerCri', both: 'cal.ownerBoth' };

/*
 * eventChip(event) — one event, as plain coloured text: emoji, then the
 * time (if any), the title (if any) and the description (if any), e.g.
 * "🍽️ · 20:30 · Cena da Mario", or just
 * "🎂". The text is grey for everyone. A personal event has the
 * owner's name, "nico" or "cri", right after the description ("Da Mario · nico"),
 * same look as the description; shared events ("both") have none. A hidden label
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
    // Then the text, in its own <span> so that on the rows it alone is cut
    // with "…" when too long, and the emoji always stays visible.
    // The pieces are joined by middle dots, and the text starts with one,
    // e.g. "🍽️ · 20:30 · Cena"; a personal event has the owner's name after
    // the description: "🍽️ · 20:30 · Cena Da Mario · nico".
    el('span', { className: 'event-text' }, [
      // The time comes first, before the title: "🍽️ · 20:30 · Cena";
      // an event with no time shows none: "🍽️ · Cena".
      ['', event.time?.slice(0, 5), event.title]
        .filter((part) => part !== null && part !== undefined)
        .join(' · '),
      // Then the description (if any), after a space, in the same small
      // light letters as the holiday name (class event-desc in calendar.css):
      // "🍽️ · 20:30 · Cena da Mario". It is last, so on a narrow phone row
      // it is the description that gets cut with "…".
      // For a personal event, the owner's name goes right after the
      // description, after a middle dot with a space on each side ("Da Mario · nico").
      // The dot is always there, even with no description ("Cena · nico");
      // same look as the description.
      // The name is aria-hidden: screen readers already hear it at the start.
      ...(event.description || personal ? [' ', el('span', { className: 'event-desc' }, [
        event.description ?? '',
        ...(personal ? [el('span', {
          // The space before the dot is only needed after a description:
          // without one, the ' ' above already separates it from the title.
          textContent: `${event.description ? ' ' : ''}· ${event.owner}`,
          'aria-hidden': 'true',
        })] : []),
      ])] : []),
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
 * dayRow(date) — builds the row of one day (an <li>), drawn as a Bootstrap
 * "card" (a white box with a thin border and rounded corners). It shows, on
 * one line:
 *   - at the start (left), a coloured block with the date, e.g. "05 · lun";
 *   - the day's events, as text coloured by owner (filled in by drawEvents());
 *   - on holidays, the holiday's name in small grey letters (with its usual
 *     capitals, e.g. "Sant'Ambrogio");
 *   - at the end (right), in one area next to each other, the icons that
 *     are not emoji: the home / office icons (drawWork()), then, always the
 *     last one on the right, the night place badge (drawPlace()).
 * The row gets extra class names that calendar.css uses to colour the
 * card: is-weekend (the whole card light blue), is-holiday (the whole card light yellow)
 * and is-today (all its text in magenta). Other days have no colour.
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

  // 1. The class names: Bootstrap's "card" plus our highlights.
  const classes = ['card', 'day-row'];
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
    // One line, from left to right: the coloured date block, the events,
    // the holiday's name (if any), then the "status" area with the home /
    // office icons (drawWork()) and, last, the night place badge (drawPlace()).
    // "day-line" (calendar.css) is a grid with the same fixed columns on
    // every row, so all of these line up from one day to the next.
    el('div', { className: 'day-line' }, [
      // First (left): the date, in its coloured block. Its background
      // colour (grey / weekend blue / holiday yellow) comes from
      // calendar.css. The text is grey ("text-body-secondary"); on
      // today's row it turns magenta. Only day and weekday ("05 · lun", with
      // a middle dot "·" between them, which sits at mid height; the
      // day always with 2 digits, taken straight from "2026-01-05"): the
      // month and year are in the month row above. Screen readers, which
      // don't see that row, get the full date from a hidden text instead
      // ("visually-hidden"), and skip the short one (aria-hidden).
      el('span', { className: 'day-date text-body-secondary' }, [
        el('span', { 'aria-hidden': 'true', textContent: `${date.slice(8)} · ${formatDate(date, { weekday: 'short' })}` }),
        el('span', {
          className: 'visually-hidden',
          textContent: formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        }),
      ]),
      // The day's events (filled in by drawEvents()), one per line, stacked
      // under each other (see .event-list in calendar.css). They can be
      // picked up and dragged to another day (makeDraggable()).
      makeDraggable(el('span', { className: 'event-list' })),
      // Always there (empty = no space, calendar.css), so drawNote() can
      // add a vacation day's text later.
      el('span', { className: 'holiday-name text-body-secondary', textContent: holiday ?? '' }),
      // Last, at the right end: ONE area ("status-slot") holding, next to
      // each other, where Nico and Cri work (filled in by drawWork()) and,
      // always the last icon on the right, the night place badge (filled in
      // by drawPlace()). Tapping anywhere in this area opens one menu to set
      // all of them (openDaySheet()).
      el('span', { className: 'status-slot' }, [
        el('span', { className: 'work-slot' }),
        el('span', { className: 'place-slot' }),
      ]),
    ]),
  ]);
}

/*
 * weekLabel(monday) — the small grey "51-dic·26" written after every Sunday,
 * before the next week's Monday ("monday"): the number of the week that
 * starts there (weekNumber(), core/js/dates.js), always 2 digits like the
 * dates ("05 · lun").
 * Not a day: no data-date, so taps and the "Today" button ignore it.
 */
function weekLabel(monday) {
  const num = String(weekNumber(monday)).padStart(2, '0');
  // Then that Monday's month, short and in small letters ("dic" / "dec";
  // "." removed, e.g. English "Dec."), and its year in 2 digits,
  // no spaces: "52-dic·27" (dash before the month, dot before the year).
  const month = formatDate(monday, { month: 'short' }).replace('.', '').toLowerCase();
  return el('li', { className: 'week-label', textContent: `${num} ${month}·${monday.slice(2, 4)}` });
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
  if (side === 'end') {
    for (let date = from; date <= to; date = addDays(date, 1)) {
      rowList.append(dayRow(date));
      if (weekday(date) === 7) rowList.append(weekLabel(addDays(date, 1)));   // 7 = Sunday
      drawPlace(date);
      drawEvents(date);
      drawWork(date);
    }
  } else {
    for (let date = to; date >= from; date = addDays(date, -1)) {
      // Going backwards, Sunday's week label goes in first, so it ends up
      // BELOW Sunday's card once the card is put on top of it.
      if (weekday(date) === 7) rowList.prepend(weekLabel(addDays(date, 1)));   // 7 = Sunday
      rowList.prepend(dayRow(date));
      drawPlace(date);
      drawEvents(date);
      drawWork(date);
    }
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
 * Gives back fetchDays()'s promise (done once the saved data is drawn).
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

  return fetchDays(from, to);
}

// true while the "past" switch is on (togglePast()).
let pastOn = false;

// true while the filter switch is on (toggleFilter()): eventsOn() then
// hides the other person's events. Off when the page opens.
let filterOn = false;

/*
 * toggleFilter() — the filter switch (funnel button in the bottom bar).
 *   OFF (when the page opens): every event is shown.
 *   ON: only the logged-in person's own events and the shared ones
 *       ("both") are shown; the other person's are hidden.
 * It redraws every day on the page (and the day sheet uses eventsOn() too,
 * so it follows the switch the next time it opens). aria-pressed tells
 * screen readers whether it's on; "active" fills the pill, like "past".
 */
function toggleFilter() {
  filterOn = !filterOn;
  filterButton.setAttribute('aria-pressed', String(filterOn));
  filterButton.classList.toggle('active', filterOn);
  redrawEvents(firstDrawn, lastDrawn);
}

/*
 * togglePast() — the "past" switch (clock button in the bottom bar).
 *   OFF (when the page opens): the list starts on today, and
 *       pulling down at the top reloads the page (listenForPull()).
 *   ON: the list glides down until all the past days of this week and of
 *       the previous one are on screen (showRecentPast()). Then scrolling up
 *       (laptop) or dragging the list down (phone) shows earlier days,
 *       DAYS_PER_LOAD at a time.
 * Turning it on adds the first earlier days at once (the top sentinel may
 * already be on screen, and the browser only reports it when it ARRIVES).
 * Turning it off starts the list over on today, as when the
 * page opens. aria-pressed tells screen readers whether it's on; "active"
 * is Bootstrap's look for a pressed button.
 */
function togglePast() {
  pastOn = !pastOn;
  pastButton.setAttribute('aria-pressed', String(pastOn));
  pastButton.classList.toggle('active', pastOn);
  if (pastOn) showRecentPast();
  else scrollToToday(false);
}

/*
 * showRecentPast() — adds the earlier days, then glides to the Monday of the
 * PREVIOUS week: it becomes the first row at the top, with the rest of that
 * week and the past days of this week below it.
 *
 * The saved events of the added days arrive a moment later and can make the
 * rows above that Monday taller, which would push it down. So once they are
 * drawn we glide to it again, unless you have already touched the page (you
 * may be scrolling somewhere else: it must not be pulled back).
 */
function showRecentPast() {
  // weekday() is 1 for Monday … 7 for Sunday: going back "weekday - 1" days
  // gives this week's Monday, and 7 more the previous week's.
  const monday = addDays(TODAY, 1 - weekday(TODAY) - 7);

  let touched = false;
  for (const type of ['pointerdown', 'wheel', 'keydown']) {
    window.addEventListener(type, () => { touched = true; }, { once: true, passive: true });
  }

  const loaded = loadEarlier();
  showDay(monday, true);
  loaded.then(() => { if (!touched) showDay(monday, true); });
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
    const onEvent = /** @type {Element} */ (touchEvent.target).closest('.event-chip');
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

// How many changes this phone has saved so far (a place, home / office, an
// event). refresh() compares it before and after loading: if it moved, the
// loaded data was read BEFORE that change and would put the old state back
// on screen, so refresh() throws it away and loads again.
let localChanges = 0;

/*
 * openDaySheet(date, section) — shows the day sheet for that day, with
 * its date (and holiday) as the title, and ONE of two things:
 *   section 'status' → in one menu: the night places to choose from, then
 *                      home / office / none for you (you tapped the area
 *                      with those icons at the right end of the row);
 *   section 'events' → the day's events and "+ Add event" (you tapped
 *                      anywhere else on the row).
 * The sheet is a Bootstrap "offcanvas" (offcanvas-bottom = it slides up from
 * the bottom; written in apps/calendar/index.html). Bootstrap does the
 * sliding, the dark background, and closing with ✕ or a tap outside it.
 * Called when you tap a day row.
 */
function openDaySheet(date, section) {
  openDate = date;
  // Night place and home / office are shown together (one menu).
  placeSection.hidden = section !== 'status';
  const holiday = holidayName(date);
  // On weekends and holidays there's no home / office to choose (nobody works).
  // On a vacation day: the day's text instead of home / office.
  const away = isAwayDay(date);
  workSection.hidden = section !== 'status' || away || isWeekend(date) || Boolean(holiday);
  noteSection.hidden = section !== 'status' || !away;
  noteInput.value = days.get(date)?.note ?? '';
  eventsSection.hidden = section !== 'events';
  daySheetTitle.textContent =
    formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    + (holiday ? ` · ${holiday}` : '');
  drawPlacePicker();
  drawWorkPicker();
  drawSheetEvents();
  /** @type {any} */ (window).bootstrap.Offcanvas.getOrCreateInstance(daySheet).show();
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
  localChanges += 1;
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
  localChanges += 1;
  events.delete(event.id);
  redrawEventDays(event);
}

/*
 * closeDaySheet() — slides the day sheet away (if it is open).
 * Used before opening the event form.
 */
function closeDaySheet() {
  /** @type {any} */ (window).bootstrap.Offcanvas.getInstance(daySheet)?.hide();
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
 * openNewBirthday(date) — the form for a new BIRTHDAY on that day: only the
 * name and the date; it is always 🎂, "compleanno", every year, no time,
 * Both (docs/calendar.md §3.4, event-form.js).
 * Called by "+ compleanno" in the day sheet.
 */
function openNewBirthday(date) {
  openForm({ date, owner: 'both', birthday: true });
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
 * place (its coloured circle, then its full name, e.g. "● Cartabbia"),
 * then "nessuno" to clear it.
 * Called when the sheet opens, after a choice is saved, and after a refresh.
 */
function drawPlacePicker() {
  const current = days.get(openDate)?.place_id ?? null;
  const choices = [...placeList.map((place) => {
    // The circle is only decoration here: the name is written next to it, so
    // screen readers skip the circle (aria-hidden) instead of reading it twice.
    const circle = rowBadge(place);
    circle.setAttribute('aria-hidden', 'true');
    return { id: place.id, label: el('span', { className: 'd-flex align-items-center gap-2' }, [circle, el('span', { textContent: placeName(place) })]) };
  }),
    { id: null, label: el('span', { textContent: t('cal.noPlace') }) }];
  drawChoices(placePicker, choices, current, choosePlace);
}

/*
 * drawWorkPicker() — home / office / trip / "nessuno" in the open day sheet, for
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
  // One button per work mode (WORK_MODES above), then "nessuno".
  const choices = [
    ...Object.entries(WORK_MODES).map(([mode, { label: key }]) => ({ id: mode, label: label(mode, key) })),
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
 *   - If it works: the row's badge updates and the ✓ moves to the new
 *     choice. The sheet stays open, because the same menu also has home /
 *     office: you close it yourself (✕ or a tap outside it) when done.
 *   - Tapping the place that is already chosen does nothing.
 *   - If it fails: a red message explains why, nothing changes and the sheet
 *     stays open, so you can simply tap again (SPEC.md §3.7).
 * Called by the buttons of the day sheet.
 */
async function choosePlace(placeId) {
  if (saving) return; // a choice is still being saved: ignore the tap
  const date = openDate;
  const before = days.get(date);
  // Already chosen: nothing to save.
  if ((before?.place_id ?? null) === placeId) return;

  // 1. Disable the buttons while the database saves the choice.
  saving = true;
  drawPlacePicker();

  try {
    // 2. Save it (see saveDayPlace() in db.js).
    await saveDayPlace(date, placeId);

    // 3. Remember the new state of the day, exactly as the database now has it:
    //    a day without a place has no row any more.
    if (placeId === null) days.delete(date);
    else days.set(date, { ...before, date, place_id: placeId });   // keeps the day's text (note)
    localChanges += 1;
    drawPlace(date);
    // (The sheet stays open: "finally" below redraws the ✓ on the new choice.)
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
 * saveNote() — saves the text typed in the open vacation day's sheet
 * (empty = no text), then shows it on the row and closes the sheet. If it
 * fails: a red message, the sheet stays open so you can try again.
 */
async function saveNote() {
  if (saving) return;
  const date = openDate;
  const note = noteInput.value.trim() || null;   // spaces only = no text
  saving = true;
  try {
    await saveDayNote(date, note);
    days.set(date, { ...days.get(date), note });
    localChanges += 1;
    drawNote(date);
    drawWork(date);   // the "+" circle goes away once there's a text (or comes back)
    closeDaySheet();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    saving = false;
  }
}

/*
 * chooseWork(mode) — like choosePlace(), for home / office / trip: saves your
 * choice for the open day ('home', 'office', 'trip', or null for "nessuno"), then
 * shows it on the row and moves the ✓ (the sheet stays open, like for the
 * places). If it fails: a red message, so you can tap again.
 * Called by the home / office buttons of the day sheet.
 */
async function chooseWork(mode) {
  if (saving) return; // a choice is still being saved: ignore the tap
  const date = openDate;
  const key = `${date}|${me}`;
  // Already chosen: nothing to save.
  if ((work.get(key) ?? null) === mode) return;

  saving = true;
  drawWorkPicker();
  try {
    await saveWork(date, me, mode);
    // Remember it exactly as the database now has it (none = no row).
    if (mode === null) work.delete(key);
    else work.set(key, mode);
    localChanges += 1;
    drawWork(date);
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
    // A tap on the status area (night place + home / office icons) opens
    // the sheet with the menu for all of them; anywhere else on the row,
    // only the day's events.
    // The status area is the last column at the right end of the card; it
    // has a fixed width and the whole height of the row (calendar.css), so
    // it's easy to hit with a finger even on days with nothing set.
    // closest() = "is the tap inside this area?".
    const row = event.target.closest('[data-date]');
    if (!row) return;
    // A vacation day's text (.away-note) opens the same menu, to change it.
    openDaySheet(row.dataset.date, event.target.closest('.status-slot, .away-note') ? 'status' : 'events');
  });
  rowList.addEventListener('keydown', (event) => {
    // Enter / Space on an event button already "clicks" it (handled above).
    if (event.target.closest('.event-chip')) return;
    // With a keyboard: Enter = the day's events, P (place) or W (work) =
    // the night place + home / office menu.
    const row = event.target.closest('[data-date]');
    const section = { Enter: 'events', ' ': 'events', p: 'status', w: 'status' }[event.key];
    if (row && section) {
      event.preventDefault(); // stop Space from scrolling the page
      openDaySheet(row.dataset.date, section);
    }
  });
  // "+ Add event" in the day sheet.
  addEventButton.addEventListener('click', () => openNewEvent(openDate));
  addBirthdayButton.addEventListener('click', () => openNewBirthday(openDate));
  // "Salva" (or Enter) in a vacation day's text field.
  noteForm.addEventListener('submit', (event) => {
    event.preventDefault();   // stay on the page (a form would otherwise reload it)
    saveNote();
  });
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
  new (/** @type {any} */ (window).Sortable)(list, {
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
  const row = /** @type {HTMLElement} */ (document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest('#day-list [data-date]'));
  const fromRow = /** @type {HTMLElement} */ (sortableEvent.from.closest('[data-date]'));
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
 * row to another's, then shows "Spostato a lun 5 gen" with an undo button.
 * Dropping it on the same day does nothing.
 * Undo ("Annulla") moves it back to where it was (saving again).
 */
async function moveEvent(id, fromDate, toDate) {
  const event = events.get(id);
  if (!event || fromDate === toDate) return;
  if (!(await saveMove(event, movedDates(event, fromDate, toDate)))) return;
  const when = formatDate(toDate, { weekday: 'short', day: 'numeric', month: 'short' });
  showNotice({
    icon: el('i', { className: 'bi bi-calendar-check', 'aria-hidden': 'true' }),
    title: t('cal.moved').replace('{date}', when),
    actionIcon: 'bi-arrow-counterclockwise',
    actionLabel: t('cal.undo'),
    keep: false, // it hides itself after a few seconds, even with a button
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
 * refresh() — loads the places and every drawn day again, with their
 * events, and redraws them (badges and events).
 * Runs when you come back to the app (it becomes visible again), as the spec
 * asks: no live updates, but fresh data each time you look (SPEC.md §6).
 */
async function refresh() {
  const [from, to] = loadRange();
  const changesBefore = localChanges;
  try {
    const [placeRows, dayRows, eventRows, yearlyRows, workRows] = await withRetry(() =>
      Promise.all([loadPlaces(), loadDays(from, to), loadEvents(from, to), loadYearlyEvents(),
        loadWork(from, to)]));
    // Something was saved meanwhile: this data is older than the screen.
    if (localChanges !== changesBefore) return refresh();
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
 * If the day has changed since the page loaded, it reloads the page instead.
 * "visibilitychange" is the browser's event for "shown / hidden".
 */
function listenForReturn() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // The app may have stayed open in the background past midnight: then
    // TODAY (worked out once, when the page loaded) is yesterday. Reloading
    // the page draws the list again around the real today.
    if (today() !== TODAY) {
      window.location.reload();
      return;
    }
    refresh();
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
  // ".bottom" = where the bar ends, counted from the top of the screen: its
  // height PLUS the small gap above it (the bar is a card, see calendar.css).
  document.documentElement.style.setProperty('--cal-header-h', `${header.getBoundingClientRect().bottom}px`);
}

/*
 * scrollToToday(smooth) — scrolls the list so TODAY is the first row at the
 * top (just below the top bar; see scroll-margin-top in calendar.css).
 * smooth = true makes it glide instead of jumping.
 * Used when the page opens, and by the "Today" button.
 */
function scrollToToday(smooth) {
  // With the "past" switch off, days before today (e.g. after a search
  // for a past day) are hidden again: the list starts over on today, as
  // when the page opens.
  if (!pastOn && firstDrawn < TODAY) restartList(TODAY, addDays(TODAY, DAYS_AFTER_AT_START));
  showDay(TODAY, smooth);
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
 * of rows. With the "past" switch off, days before today are
 * only drawn when the day itself is in the past (you asked for it);
 * otherwise the list starts no earlier than today. Scrolling then adds
 * more days as usual.
 * Used by the "Today" button, the "past" switch and search.
 */
function showDay(date, smooth) {
  if (date < firstDrawn || date > lastDrawn) {
    const before = addDays(date, -DAYS_BEFORE_AT_START);
    // (Day strings compare correctly as text: "earlier" = smaller.)
    const from = pastOn || date < TODAY || before > TODAY ? before : TODAY;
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

// ===========================================================================
// START
// ===========================================================================

/*
 * start() — runs once when the page opens.
 */
async function start() {
  // 1. Texts in the chosen language. The top bar's title is the app's
  //    name in that language (calendar.css writes it in capitals).
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.title = `${app.name[lang]} · 00`;
  document.getElementById('page-title').textContent = app.name[lang];

  // 2. The access check. If you may not be here, the browser moves to another
  //    page and the lines below never run. Meanwhile only the loading circle shows.
  const { apps } = await requirePage(APP_ID);

  // 3. Build the ☰ menu (with the apps you may use).
  renderMenu(APP_ID, apps);

  // 4. Load the places and the saved days of the first days to draw
  //    (loadRange). The loading circle stays until they arrive; with
  //    no connection, withRetry() shows the banner and keeps trying
  //    (Promise.all = do both at the same time, wait for both).
  firstDrawn = TODAY;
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
    // Tell the page who is logged in: Nico gets his own main colours, and
    // the phone's top strip takes the top bar's colour (core/js/ui.js).
    setPerson(me);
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

  // 6. Show the top bar, the bottom bar and the list (instead of the
  //    loading circle) all at once, and jump to this week.
  header.hidden = false;
  document.getElementById('cal-bottom-bar').hidden = false;
  showView('view-ready');
  measureHeader();
  window.addEventListener('resize', measureHeader);
  scrollToToday(false);

  // Cri gets a message when CHF-EUR's signal is green (docs/chfeur.md §3.5). If the
  // file can't be loaded, just no message.
  if (me === 'cri' && apps.some((a) => a.id === 'chfeur')) {
    import('../../chfeur/js/menu-signal.js').then((file) => file.notifyWhenGreen()).catch(() => {});
  }

  // 7. From now on: more days while scrolling,
  //    taps open the day sheet, data refreshes when you come back, pulling
  //    down at the top reloads, and the "Today" and "past" buttons work.
  watchScrolling();
  listenToTaps();
  listenForReturn();
  listenForPull();
  todayButton.hidden = false;
  todayButton.addEventListener('click', () => scrollToToday(true));
  pastButton.addEventListener('click', togglePast);
  filterButton.addEventListener('click', toggleFilter);
  initSearch({ eventChip, onPick: jumpTo });
  // Show the ⋮ menu only now: all its items (search, settings, past) work from here.
  moreButton.hidden = false;
  // The ⋮ menu in the top bar (backup) too: initBackup() just below sets it up.
  document.getElementById('top-more').hidden = false;
  initBackup({ onChanged: refresh });
  // The garbage schedule pop-up (the ⋮ menu's "Rifiuti" item): drawn once.
  initGarbage();
}

start();
