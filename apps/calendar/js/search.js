/*
 * =============================================================================
 * apps/calendar/js/search.js — searching events by title (docs/calendar.md §3.6)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The 🔍 button in the top bar opens a panel that slides down from the top
 *   (a Bootstrap "offcanvas", written in apps/calendar/index.html) with a
 *   search field. While you type, this file asks the database for the events
 *   whose TITLE contains what you typed (upper/lower case doesn't matter),
 *   and lists them by date:
 *     - a normal event: its day, e.g. "sab 5 dic 2026";
 *     - a multi-day event: once, with its range, "sab 5 dic 2026 – lun 7 dic 2026";
 *     - a yearly event: once, on its date CLOSEST TO TODAY, past or future
 *       (a birthday 10 days ago shows that date, not next year's).
 *   Tapping a result closes the panel and app.js jumps to that day.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls initSearch() once when the calendar starts,
 *   giving it two of its own functions (see initSearch below).
 * =============================================================================
 */

import { isNetworkError } from '../../../core/js/supabase.js';
import { t, formatDate } from '../../../core/js/i18n.js';
import { el, showToast } from '../../../core/js/ui.js';
import { today, parts, sameDayInYear, daysBetween } from '../../../core/js/dates.js';
import { searchEvents } from './db.js';

// The parts of the panel (found once, by their id in index.html).
// The /** @type {...} */ (...) parts only tell the code editor what kind of
// element each one is (a text field, a button, ...), so it knows that
// .value, .checked or .disabled exist. They change nothing when the app runs.
const panel = document.getElementById('search-panel');
const input = /** @type {HTMLInputElement} */ (document.getElementById('search-input'));
const results = document.getElementById('search-results');

// Search only from this many letters on (one letter would find almost
// everything).
const MIN_LETTERS = 2;

// How long to wait after the last key press before searching (in
// milliseconds), so we don't ask the database at every single letter.
const TYPING_PAUSE = 300;

/*
 * initSearch({ eventChip, onPick }) — gets the panel ready.
 *   eventChip(event) — app.js's function that draws an event ("🍽️ · Cena
 *                      · 20:30 N"), so results look like the day rows;
 *   onPick(date)     — app.js's function that jumps to a day.
 */
export function initSearch({ eventChip, onPick }) {
  let timer = null;     // the waiting time after a key press (see TYPING_PAUSE)
  let latest = 0;       // number of the newest search (older answers are ignored)
  let picked = null;    // the day of the tapped result, until the panel has closed

  // Typing: start the waiting time again; search when it runs out.
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(run, TYPING_PAUSE);
  });

  // Once the panel is open, put the cursor in the field (the phone's
  // keyboard opens).
  panel.addEventListener('shown.bs.offcanvas', () => input.focus());

  // Once the panel has finished closing, jump to the tapped day (jumping
  // while it's still sliding away would fight with Bootstrap, which keeps
  // the page from scrolling while a panel is open).
  panel.addEventListener('hidden.bs.offcanvas', () => {
    if (picked) onPick(picked);
    picked = null;
  });

  /*
   * run() — searches for what's in the field and shows the results.
   * Each search gets a number; if you typed more while the database was
   * answering, the answer to the older search arrives too late and is
   * thrown away, so the list always matches what's in the field.
   */
  async function run() {
    const text = input.value.trim();
    const number = ++latest;
    if (text.length < MIN_LETTERS) {
      results.replaceChildren();
      return;
    }
    showGhosts();
    try {
      const found = await searchEvents(text);
      if (number !== latest) return; // an older search: ignore it
      showResults(found);
    } catch (error) {
      if (number !== latest) return;
      results.replaceChildren();
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    }
  }

  /*
   * showResults(found) — one button per event, sorted by the date shown.
   * Tapping one remembers its day and closes the panel (the jump happens
   * when the panel is closed, see above).
   */
  function showResults(found) {
    if (found.length === 0) {
      results.replaceChildren(el('div', { className: 'text-body-secondary small p-2', textContent: t('cal.noResults') }));
      return;
    }
    const items = found
      .map((event) => ({ event, date: event.yearly ? closestOccurrence(event, today()) : event.date }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    results.replaceChildren(...items.map(({ event, date }) => el('button', {
      type: 'button',
      className: 'list-group-item list-group-item-action py-2',
      onclick: () => {
        picked = date;
        /** @type {any} */ (window).bootstrap.Offcanvas.getOrCreateInstance(panel).hide();
      },
    }, [
      el('div', { className: 'small text-body-secondary', textContent: dateLabel(event, date) }),
      eventChip(event),
    ])));
  }
}

/*
 * showGhosts() — grey pulsing bars in the results while the database is
 * answering (the same "ghost" look as the day list while it loads).
 */
function showGhosts() {
  const ghost = () => el('div', { className: 'list-group-item placeholder-glow py-2' }, [
    el('span', { className: 'placeholder col-5 d-block mb-1' }),
    el('span', { className: 'placeholder col-8 d-block' }),
  ]);
  results.replaceChildren(ghost(), ghost(), ghost());
}

/*
 * dateLabel(event, date) — the date written above a result: one day, or
 * "start – end" for a multi-day event.
 */
function dateLabel(event, date) {
  const long = (d) => formatDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return event.end_date ? `${long(event.date)} – ${long(event.end_date)}` : long(date);
}

/*
 * closestOccurrence(event, from) — the day of a yearly event that is closest
 * to "from" (today): it looks at last year, this year and next year (never
 * before the event's start year) and takes the nearest; when two are
 * equally near, the future one.
 * Example: today 2026-12-01, birthday 1990-11-25 → 2026-11-25 (6 days ago),
 * not 2027-11-25.
 */
function closestOccurrence(event, from) {
  const startYear = parts(event.date).year;
  const year = parts(from).year;
  const candidates = [year - 1, year, year + 1]
    .filter((y) => y >= startYear)
    .map((y) => sameDayInYear(event.date, y));
  if (candidates.length === 0) return event.date; // it starts after next year
  return candidates.reduce((best, date) => {
    const distance = Math.abs(daysBetween(from, date));
    const bestDistance = Math.abs(daysBetween(from, best));
    return distance < bestDistance || (distance === bestDistance && date > best) ? date : best;
  });
}
