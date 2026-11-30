/*
 * =============================================================================
 * apps/calendar/js/app.js — the logic of the calendar page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Everything that happens on the calendar page (docs/calendar.md).
 *   SO FAR (stage 2, step 1) it:
 *     1. checks you're logged in and allowed to use the calendar
 *        (otherwise you're sent elsewhere, see requirePage() in core/js/supabase.js);
 *     2. builds the ☰ menu;
 *     3. draws the DAY LIST (§3.1): one row per day, with weekends, holidays
 *        and today highlighted, the 1st of each month marked, and the week number on
 *        Mondays. It opens on today and adds more days when you scroll near
 *        the top or the bottom;
 *     4. runs the "Today" button and keeps the year in the top bar up to date.
 *   Places, events, search and settings are added in the next steps.
 *
 * WHO USES IT
 *   Loaded by apps/calendar/index.html. Uses the shared files in core/js/,
 *   plus holidays.js and strings.js from this folder.
 *
 * WORDS USED BELOW
 *   - "DOM": the page as the browser holds it in memory, a tree of elements
 *     (<div>, <li>, ...). Changing the DOM from JavaScript changes the screen.
 *   - A "day string" is a day written as "YYYY-MM-DD" (see core/js/dates.js).
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { showView, renderMenu, el } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { today, addDays, isWeekend, weekday, isoWeek } from '../../../core/js/dates.js';
import { holidayName } from './holidays.js';
import './strings.js'; // adds the calendar's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'calendar';

// How many days are drawn when the page opens: this many BEFORE today…
const DAYS_BEFORE_AT_START = 30;
// …and this many AFTER today.
const DAYS_AFTER_AT_START = 90;
// How many more days are added each time you scroll near the top or bottom.
const DAYS_PER_LOAD = 60;

// The elements of the page we work with (found once, by their id).
const header = document.getElementById('cal-header');
const pageTitle = document.getElementById('page-title');
const todayButton = document.getElementById('btn-today');
const dayList = document.getElementById('day-list');

// The first and last day currently drawn in the list (day strings).
// They grow outwards as more days are added.
let firstDrawn = null;
let lastDrawn = null;

// Today's day string, worked out once when the page opens.
const TODAY = today();

// ===========================================================================
// DRAWING THE DAYS
// ===========================================================================

/*
 * The list is one <ul> with one row (<li>) per day. Before it and after it
 * there's an invisible "sentinel" element: when one of them comes close to
 * the screen, more days are added on that side (see watchScrolling()).
 * There are no separate month rows: the month is in each date, and the 1st
 * of every month has a blue line on top (calendar.css) to mark the change.
 * "list-group-flush" = Bootstrap list without outer borders or rounded corners.
 */
const topSentinel = el('div', { 'aria-hidden': 'true' });
const rowList = el('ul', { className: 'list-group list-group-flush' });
const bottomSentinel = el('div', { 'aria-hidden': 'true' });

/*
 * dayRow(date) — builds the row of one day (an <li>). It shows:
 *   - the date, e.g. "lun 5 gen 2026";
 *   - on holidays, right after the date on the same line, the holiday's
 *     name in small grey letters;
 *   - on the right of the same line, the week number (Mondays, "sett. 2"),
 *     in the same small grey letters.
 * The row gets extra class names that calendar.css uses to colour it:
 * is-weekend (grey), is-holiday (yellow), is-today (all its text in magenta),
 * is-month-start (blue line on top of the 1st of each month), and
 * is-year-start (that line in magenta on 1 January).
 * Weekends and holidays are also said in words (the day name, the holiday
 * name). Today is shown by its colour on screen, and screen readers are told
 * "this is today" by aria-current="date" (see step 3).
 * Everything on the row is in small letters: the date already comes that way
 * from formatDate(), and Bootstrap's "text-lowercase" class does the same for
 * the week number and the holiday name, without changing the texts themselves.
 */
function dayRow(date) {
  const holiday = holidayName(date);
  const isToday = date === TODAY;

  // 1. The class names: Bootstrap's "list-group-item" plus our highlights.
  const classes = ['list-group-item', 'day-row'];
  if (isWeekend(date)) classes.push('is-weekend');
  if (holiday) classes.push('is-holiday');
  if (isToday) classes.push('is-today');
  if (date.endsWith('-01')) classes.push('is-month-start');  // "2026-12-01" = the 1st
  if (date.endsWith('-01-01')) classes.push('is-year-start'); // "2027-01-01" = 1 January

  // 2. The right side of the first line: the week number (Mondays only).
  const extras = [];
  if (weekday(date) === 1) {
    const week = isoWeek(date);
    extras.push(el('span', {
      className: 'small text-body-secondary text-lowercase',
      textContent: `${t('cal.week')} ${week}`,
      'aria-label': `${t('cal.weekFull')} ${week}`, // screen readers say "Settimana 2", not "Sett."
    }));
  }

  // 3. Put it all together.
  //    data-date lets other code find the row of a given day
  //    (e.g. the Today button); aria-current="date" tells screen readers
  //    "this is today".
  return el('li', {
    className: classes.join(' '),
    'data-date': date,
    ...(isToday ? { 'aria-current': 'date' } : {}),
  }, [
    el('div', { className: 'd-flex align-items-baseline gap-2' }, [
      // Left side: the date, then the holiday's name (if any), in the same
      // small grey style as the week number. "me-auto" on this group pushes
      // the week number to the right end of the line.
      el('span', { className: 'me-auto' }, [
        formatDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
        ...(holiday
          ? [el('span', { className: 'small text-body-secondary text-lowercase ms-2', textContent: holiday })]
          : []),
      ]),
      ...extras,
    ]),
  ]);
}

/*
 * addDaysToList(from, to, side) — draws every day from "from" to "to"
 * (both included) and adds them to the list:
 *   side = 'end'   → after the days already there (going into the future);
 *   side = 'start' → before them (going into the past).
 * When adding at the start, the days are added from the LAST to the first,
 * each one at the very top, so they end up in the right order.
 */
function addDaysToList(from, to, side) {
  if (side === 'end') {
    for (let date = from; date <= to; date = addDays(date, 1)) {
      rowList.append(dayRow(date));
    }
  } else {
    for (let date = to; date >= from; date = addDays(date, -1)) {
      rowList.prepend(dayRow(date));
    }
  }
  // (Comparing day strings with <= and >= works because "YYYY-MM-DD" text
  //  sorts in the same order as the days themselves.)
}

/*
 * loadLater() — adds the next DAYS_PER_LOAD days at the bottom.
 * Runs when you scroll near the end of the list.
 */
function loadLater() {
  const from = addDays(lastDrawn, 1);
  const to = addDays(lastDrawn, DAYS_PER_LOAD);
  addDaysToList(from, to, 'end');
  lastDrawn = to;
}

/*
 * loadEarlier() — adds the previous DAYS_PER_LOAD days at the top.
 * Runs when you scroll near the beginning of the list.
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
}

/*
 * watchScrolling() — adds more days when you scroll near either end.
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
      if (entry.target === topSentinel) loadEarlier();
      else loadLater();
    }
  }, { rootMargin: '800px 0px' });

  observer.observe(topSentinel);
  observer.observe(bottomSentinel);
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
  document.documentElement.style.setProperty('--cal-header-h', `${header.offsetHeight}px`);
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
  const row = document.elementFromPoint(window.innerWidth / 2, y)?.closest('[data-date]');
  if (row) pageTitle.textContent = row.dataset.date.slice(0, 4);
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
  // weekday() is 1 on Monday … 7 on Sunday, so going back (weekday - 1) days
  // from today lands on this week's Monday (0 days back if today is Monday).
  const monday = addDays(TODAY, 1 - weekday(TODAY));
  const row = dayList.querySelector(`[data-date="${monday}"]`);
  row.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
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

  // 4. Draw the first days around today (the list sits between the two sentinels).
  dayList.append(topSentinel, rowList, bottomSentinel);
  firstDrawn = addDays(TODAY, -DAYS_BEFORE_AT_START);
  lastDrawn = addDays(TODAY, DAYS_AFTER_AT_START);
  addDaysToList(firstDrawn, lastDrawn, 'end');

  // 5. Show the list (instead of the ghost rows) and jump to today.
  showView('view-ready');
  measureHeader();
  window.addEventListener('resize', measureHeader);
  scrollToToday(false);
  updateYear();

  // 6. From now on: more days while scrolling, the year follows the scroll,
  //    and the "Today" button works.
  watchScrolling();
  listenToScroll();
  todayButton.hidden = false;
  todayButton.addEventListener('click', () => scrollToToday(true));
}

start();
