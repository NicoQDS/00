/*
 * =============================================================================
 * apps/weight/js/app.js — the logic of the Peso page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/weight/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads both people's weights, goals and heights from the database;
 *     3. draws the first card: the current weight in big numbers and the chart
 *        (js/chart.js), with the range pills (6M … Max);
 *     4. fills the second card: the change over time, the lowest / average /
 *        highest, the goal and the BMI;
 *     5. opens the form to type in a weight (js/entry-form.js), the one for the goal
 *        and the height (js/goal-form.js) and the list of saved days (js/history.js);
 *     6. switches between your weight (shown first) and the other person's.
 *   Each person can change only their own values.
 *   Spec: docs/weight.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/values.js for the maths, js/strings.js for
 *     this app's texts. It's built like apps/networth/js/app.js.
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { addDays } from '../../../core/js/dates.js';
import { showView, renderMenu, el, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { monthsBefore } from '../../networth/js/values.js';
import { loadEntries, loadProfiles, loadMyPerson } from './db.js';
import { bmi, bmiRange, changeSince, formatChange, formatKg, summary } from './values.js';
import { openEntryForm } from './entry-form.js';
import { openGoalForm } from './goal-form.js';
import { openHistory } from './history.js';
import { drawWeightChart } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'weight';

// A person without a saved goal and height.
const NO_PROFILE = { goal_kg: null, height_cm: null };

// The two people: their name, saved weights (oldest first) and goal + height.
// Filled in by start().
const people = {
  mine: { name: '', entries: [], profile: NO_PROFILE },
  other: { name: '', entries: [], profile: NO_PROFILE },
};

// Whose weight is shown: 'mine' (the default) or 'other'.
let view = 'mine';

// The period: how many months, '6', '12', '24', '36' or '60', or 'all' (the default:
// every saved day). The same values as the pills' data-range in index.html, where the
// default one has aria-pressed="true": to change the default, change both.
let range = 'all';

// When the chart's animation started (performance.now()). -Infinity = no animation.
let chartStart = -Infinity;

// After saving or deleting, the animation waits for the form to close (milliseconds).
const FORM_CLOSES = 300;

/*
 * rangeEntries() — the saved days of the chosen period, counted back from the newest one.
 */
function rangeEntries() {
  const { entries } = people[view];
  if (range === 'all' || entries.length === 0) return entries;
  const first = monthsBefore(entries.at(-1).day, Number(range));
  return entries.filter((entry) => entry.day >= first);
}

/*
 * drawChart(extra) — (re)draws the chart, or, with nothing saved, a short text.
 * Input: extra — how many pixels taller to draw it (see drawCards).
 */
function drawChart(extra = 0) {
  const box = document.getElementById('wt-chart');
  const { entries, profile } = people[view];
  if (entries.length === 0) {
    box.replaceChildren(el('p', {
      className: 'wt-empty', textContent: t(view === 'mine' ? 'wt.emptyMine' : 'wt.empty'),
    }));
    return;
  }
  drawWeightChart(box, rangeEntries(), profile.goal_kg, extra, chartStart);
}

/*
 * fillNumbers() — writes the big number with its date and name, and all the numbers
 * of the second card. A number that can't be worked out yet is a "–".
 */
function fillNumbers() {
  const { name, entries, profile } = people[view];
  const last = entries.at(-1);
  const current = last?.kg ?? null;
  const write = (id, text) => { document.getElementById(id).textContent = text; };

  // 1. The first card. "72,4" → "72" big and ",4 kg" half as big (networth.css).
  const [whole, decimal] = formatKg(current).split(',');
  document.getElementById('wt-current').replaceChildren(
    whole, el('span', { className: 'nw-total-cents', textContent: `${decimal ? `,${decimal}` : ''} kg` }),
  );
  write('wt-whose', name);
  document.getElementById('wt-last-badge').hidden = !last;
  write('wt-last-day', last ? formatDate(last.day, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

  // 2. The change, from the newest saved day back.
  const since = (day) => formatChange(last ? changeSince(entries, day(last.day)) : null);
  write('wt-week', since((day) => addDays(day, -7)));
  write('wt-month', since((day) => monthsBefore(day, 1)));
  write('wt-year', since((day) => monthsBefore(day, 12)));

  // 3. Lowest, average and highest of the chosen period; its name is after the title.
  const { min, average, max } = summary(rangeEntries());
  write('wt-range-name', t(range === 'all' ? 'wt.rangeAll' : `wt.range${range}`));
  write('wt-min', formatKg(min));
  write('wt-average', formatKg(average));
  write('wt-max', formatKg(max));

  // 4. The goal, what's left to it (negative = kilos to lose) and the BMI.
  const goal = profile.goal_kg;
  write('wt-goal', formatKg(goal));
  write('wt-to-go', formatChange(goal === null || current === null ? null : goal - current));
  const index = bmi(current, profile.height_cm);
  write('wt-bmi', formatKg(index));
  write('wt-bmi-range', index === null ? '' : t(`wt.bmi.${bmiRange(index)}`));
}

/*
 * drawCards() — (re)draws everything so that the cards fill the screen down to the
 * bottom bar: first the chart at its normal height, then, if there's room left under
 * the cards, again that much taller. On a small screen the page scrolls.
 */
function drawCards() {
  fillNumbers();
  drawChart();
  const lastCard = document.querySelector('#view-ready > .nw-card:last-child');
  const margin = parseFloat(getComputedStyle(lastCard).marginBottom);
  const cardsEnd = lastCard.getBoundingClientRect().bottom + window.scrollY + margin;
  const room = Math.floor(document.getElementById('wt-bottom-bar').getBoundingClientRect().top - cardsEnd);
  if (room > 0) drawChart(room);
}

/*
 * animateCards(wait) — draws the cards with the chart's animation, after "wait"
 * milliseconds.
 */
function animateCards(wait = 0) {
  chartStart = performance.now() + wait;
  drawCards();
}

/*
 * show(next) — shows another person's weight: 'mine' or 'other'. The + and the goal
 * are only on your own.
 */
function show(next) {
  view = next;
  const isOther = view === 'other';
  document.getElementById('btn-entry').hidden = isOther;
  document.getElementById('btn-goal').hidden = isOther;
  // Filled pill = on.
  const button = document.getElementById('btn-person');
  button.classList.toggle('active', isOther);
  button.setAttribute('aria-pressed', String(isOther));
  animateCards();
}

/*
 * setEntries(day, added) — after saving or deleting: "added" ([entry] or []) takes the
 * place of that day's weight, and the cards are redrawn.
 */
function setEntries(day, added) {
  const me = people.mine;
  me.entries = [...me.entries.filter((entry) => entry.day !== day), ...added]
    .sort((a, b) => a.day.localeCompare(b.day));
  animateCards(FORM_CLOSES);
}

/*
 * listenToTaps() — connects the taps on the page to what they do:
 *   - the range pills (6M … Max) → change the period of the chart and of the
 *     lowest / average / highest;
 *   - the + → the form with today's date;
 *   - the clock → the list of saved days; a day of yours tapped there opens in the form;
 *   - the person → the other person's weight, or back to yours;
 *   - the target → the form for the goal and the height;
 *   - the window changes size (e.g. the phone is turned) → redraw the chart.
 * Called once, when the page is ready.
 */
function listenToTaps() {
  const pills = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.nw-pill'));
  for (const pill of pills) {
    pill.addEventListener('click', () => {
      range = pill.dataset.range;
      for (const p of pills) p.setAttribute('aria-pressed', String(p === pill));
      animateCards();
    });
  }
  // openForm(day) — opens the form on that day (undefined = today).
  const openForm = (day) => openEntryForm({
    entries: people.mine.entries,
    day,
    onSaved: (entry) => setEntries(entry.day, [entry]),
    onDeleted: (deleted) => setEntries(deleted, []),
  });
  document.getElementById('btn-entry').addEventListener('click', () => openForm());
  document.getElementById('btn-history').addEventListener('click', () => {
    // Only your own days can be opened in the form.
    openHistory(people[view].entries, view === 'mine' ? openForm : null);
  });
  document.getElementById('btn-person').addEventListener('click', () => show(view === 'mine' ? 'other' : 'mine'));
  document.getElementById('btn-goal').addEventListener('click', () => {
    openGoalForm(people.mine.profile, (profile) => {
      people.mine.profile = profile;
      animateCards(FORM_CLOSES);
    });
  });
  window.addEventListener('resize', drawCards);
}

/*
 * start() — runs once when the page opens (see the list at the top).
 */
async function start() {
  // 1. Texts in the chosen language; the title is the app's name
  //    ("Peso", from core/js/apps.js).
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.title = `${app.name[lang]} · 00`;
  document.getElementById('page-title').textContent = app.name[lang];

  // 2. The access check (moves to another page if you may not be here).
  const { session, apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on this app.
  renderMenu(APP_ID, apps);

  // 4. Load the weights, the goals and who is logged in, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  let loaded = false;
  try {
    const [entries, profiles, me] = await withRetry(() =>
      Promise.all([loadEntries(), loadProfiles(), loadMyPerson()]));
    // The rows of both people arrive together: yours have your id.
    const isMine = (row) => row.user_id === session.user.id;
    const isOther = (row) => !isMine(row);
    const [myName, otherName] = me === 'cri' ? ['Cri', 'Nico'] : ['Nico', 'Cri'];
    people.mine = { name: myName, entries: entries.filter(isMine), profile: profiles.find(isMine) ?? NO_PROFILE };
    people.other = { name: otherName, entries: entries.filter(isOther), profile: profiles.find(isOther) ?? NO_PROFILE };
    document.getElementById('btn-person-name').textContent = t('wt.weightOf').replace('{name}', otherName);
    // Nico gets his own main colours, as in the other apps (core/js/ui.js).
    setPerson(me);
    loaded = true;
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Show the bars and the cards instead of the loading circle (all at
  //    once), then draw the cards (the chart needs the card to be visible, to
  //    know how wide it is), listen to taps.
  document.getElementById('wt-header').hidden = false;
  document.getElementById('wt-bottom-bar').hidden = false;
  showView('view-ready');
  show('mine');
  // Nothing could be read: no forms, or they would look as if nothing was ever saved.
  if (!loaded) {
    document.getElementById('btn-entry').hidden = true;
    document.getElementById('btn-goal').hidden = true;
  }
  // The heights are measured: again once the page's font has arrived.
  document.fonts.ready.then(drawCards);
  listenToTaps();
}

start();
