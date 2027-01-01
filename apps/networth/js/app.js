/*
 * =============================================================================
 * apps/networth/js/app.js — the logic of the Patrimonio page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/networth/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads both people's accounts and saved values from the database;
 *     3. draws the Total card: the total in big numbers and the chart of
 *        the saved days, split by category (js/chart.js), with the range pills (6M … Max);
 *     4. draws the Categories card: a donut chart, one slice per category,
 *        with its share of the total (%) and its euros;
 *     5. opens the form to type in a day's values (js/entry-form.js) from the
 *        + in the top bar;
 *     6. switches between your net worth (shown first), the other person's and the
 *        two added up, with two buttons in the bottom bar.
 *   Each person can change only their own values.
 *   Spec: docs/networth.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/values.js for the sums (how the totals are
 *     counted is explained there), js/chart.js for the charts,
 *     js/entry-form.js for the form,
 *     js/strings.js for this app's texts.
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { showView, renderMenu, el, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadAccounts, loadEntries, loadMyPerson } from './db.js';
import { toDays, addUp, monthsBefore } from './values.js';
import { openEntryForm } from './entry-form.js';
import { openHistory } from './history.js';
import { drawAreaChart, drawDonut } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'networth';

// The 4 categories, in the order they're shown (docs/networth.md §3.3).
// Must match the "check" on nw_accounts.category in supabase/networth.sql.
const CATEGORIES = ['immobili', 'banche', 'portafoglio', 'previdenza'];

// The accounts and every saved value, as js/db.js gives them: yours, and the other
// person's (only to look at). Filled in by start().
let accounts = [];
let entries = [];
let otherAccounts = [];
let otherEntries = [];

// Whose net worth is shown: 'mine' (the default), 'other' or 'both' (added up).
let view = 'mine';

// The names written under the total. Filled in by start().
let names = { mine: '', other: '', both: '' };

// The saved days shown now, oldest first, already added up (js/values.js, toDays):
// [{ day: '2026-12-29', net_worth: …, parts: { banche: …, … } }, …].
// Empty = nothing saved: everything is 0.
let days = [];

// The chart's range: how many months, '6', '12', '24', '36' or '60', or 'all'
// (the default: every saved day).
// The same values as the pills' data-range in index.html, where the default one
// has aria-pressed="true": to change the default, change both.
let range = 'all';

// When the screen is taller than the two cards need, how much of the extra height
// goes to the chart: 0.7 = 70%; the rest (30%) goes to the donut.
const CHART_SHARE = 0.7;

// Number format, the Italian way: whole euros, e.g. 123456.78 → "123.457".
// useGrouping 'always' = put the dot also in 4-digit numbers ("1.234"):
// by default Italian leaves them as "1234".
const EURO = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
// The same with the cents, always 2 decimals: only for the total in big numbers.
const EURO_CENTS = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always',
});

// When the animation of each card started (performance.now(); js/chart.js, play()).
// -Infinity = long ago: no animation. Set by animateCards().
let chartStart = -Infinity;
let donutStart = -Infinity;

// After saving or deleting a day, the animations wait for the form to close (milliseconds).
const FORM_CLOSES = 300;

/*
 * money(amount) — an amount as shown on the page: "€ 12.345", or
 * "€ -12.345" for a debt.
 */
function money(amount) {
  return `€ ${EURO.format(amount)}`;
}

/*
 * percentages(values) — whole percentages of the values that ALWAYS add up
 * to exactly 100 (plain rounding can give 99 or 101: 33,3 + 33,3 + 33,3).
 * How ("largest remainder"): round every percentage down, then give the
 * missing points, one each, to those that lost the most when rounded down.
 * Input: positive numbers, e.g. [1, 1, 1]. Returns e.g. [34, 33, 33].
 */
function percentages(values) {
  const sum = values.reduce((a, b) => a + b, 0);
  const exact = values.map((v) => (v / sum) * 100);
  const result = exact.map(Math.floor);
  let missing = 100 - result.reduce((a, b) => a + b, 0);
  // Positions sorted by what they lost (biggest first).
  const order = exact.map((e, i) => i).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
  for (const i of order) {
    if (missing <= 0) break;
    result[i] += 1;
    missing -= 1;
  }
  return result;
}

/*
 * drawCategories() — (re)draws the Categories card (docs/networth.md §3.3):
 *   - each category's value = its part of the newest saved day, debts
 *     included (Immobili = home + mortgage), so the values add up to the
 *     net worth and the percentages to 100%;
 *   - a donut chart, one slice per category, as big as its share of the total
 *     (js/chart.js, drawDonut; colour: --color-nw-<category> in core/css/base.css);
 *   - a line joins every slice to its label: name, percentage and euros;
 *   - under the donut, the categories without a slice, if any.
 * A category below zero (more debts than assets) has only its name and
 * value, in red: no
 * slice and no percentage, and the others' percentages don't count it.
 * All 4 categories are always there: one worth 0 has no slice, 0% and € 0.
 * Input: extra — how many pixels taller to draw the donut (see drawCards).
 */
function drawCategories(extra = 0) {
  const list = document.getElementById('nw-cat-list');
  list.replaceChildren();

  // [{ category, value }] for the 4 categories, biggest first.
  const parts = CATEGORIES
    .map((category) => ({
      category,
      value: days.at(-1)?.parts[category] ?? 0,
    }))
    .sort((a, b) => b.value - a.value);

  // The categories above zero come first, so percents[i] belongs to parts[i];
  // the ones worth 0 have no slice: 0%.
  const percents = percentages(parts.filter((part) => part.value > 0).map((part) => part.value));
  const shown = parts.filter((part) => part.value > 0)
    .map((part, i) => ({ ...part, percent: `${percents[i]}%`, euros: money(part.value) }));
  drawDonut(document.getElementById('nw-donut'), shown, extra, donutStart);

  // The categories without a slice, under the donut.
  const others = parts.filter((part) => part.value <= 0);
  list.hidden = others.length === 0;
  for (const part of others) {
    const red = part.value < 0 ? ' is-negative' : '';
    list.append(el('li', {}, [
      el('span', { className: `nw-cat-name${red}`, textContent: t(`nw.cat.${part.category}`) }),
      ...(red ? [] : [el('span', {
        className: 'nw-cat-percent', style: `color: var(--color-nw-${part.category})`, textContent: '0%',
      })]),
      el('span', { className: `nw-cat-euro${red}`, textContent: money(part.value) }),
    ]));
  }
}

/*
 * chartDays() — the saved days the chart shows for the chosen range:
 *   'all'       → every one;
 *   '6', '12' … → those of the last 6, 12 … months, counted back from the newest one.
 * With nothing saved: the range's first day and today, both 0, so the empty
 * chart is there from the start ('all' = 12 months).
 */
function chartDays() {
  if (days.length === 0) {
    const first = monthsBefore(today(), range === 'all' ? 12 : Number(range));
    return [first, today()].map((day) => ({ day, net_worth: 0, parts: {} }));
  }
  if (range === 'all') return days;
  const first = monthsBefore(days.at(-1).day, Number(range));
  return days.filter((row) => row.day >= first);
}

/*
 * drawTotal() — (re)draws the Total card: the total of the newest saved day in
 * big numbers and the chart for the chosen range.
 * Input: extra — how many pixels taller to draw the chart (see drawCards).
 */
function drawTotal(extra = 0) {
  // "250.374,69" → "250.374" and "69": the cents are half as big (networth.css).
  const [euros, cents] = EURO_CENTS.format(days.at(-1)?.net_worth ?? 0).split(',');
  document.getElementById('nw-total-big').replaceChildren(
    `€ ${euros}`, el('span', { className: 'nw-total-cents', textContent: `,${cents}` }),
  );
  drawAreaChart(document.getElementById('nw-chart'), chartDays(), CATEGORIES, extra, chartStart);
}

/*
 * drawCards() — (re)draws both cards so that they fill the screen, down to the
 * bottom bar: first at their normal height, then, if there's room left under
 * them, again with that room shared out: CHART_SHARE to the chart, the rest to
 * the donut. On a small screen there's no room left: the page scrolls.
 */
function drawCards() {
  drawTotal();
  drawCategories();
  const lastCard = document.querySelector('#view-ready > .nw-card:last-child');
  const margin = parseFloat(getComputedStyle(lastCard).marginBottom);
  const cardsEnd = lastCard.getBoundingClientRect().bottom + window.scrollY + margin;
  const room = Math.floor(document.getElementById('nw-bottom-bar').getBoundingClientRect().top - cardsEnd);
  if (room <= 0) return;
  const forChart = Math.round(room * CHART_SHARE);
  drawTotal(forChart);
  drawCategories(room - forChart);
}

/*
 * animateCards(wait) — draws both cards with their animations, after "wait"
 * milliseconds: when the page opens and when the saved values change.
 */
function animateCards(wait = 0) {
  chartStart = performance.now() + wait;
  donutStart = chartStart;
  drawCards();
}

/*
 * listenToTaps() — connects the taps on the page to what they do:
 *   - the range pills (6M … Max) → change the chart's range;
 *   - the + → the form with today's date;
 *   - the clock → the list of saved days; a day of yours tapped there opens in the form;
 *   - the person → the other person's net worth, or back to yours;
 *   - the two people → both net worths added up, or back to yours;
 *   - the window changes size (e.g. the phone is turned) → redraw the charts
 *     at the new size.
 * Called once, when the page is ready.
 */
function listenToTaps() {
  for (const pill of document.querySelectorAll('.nw-pill')) {
    pill.addEventListener('click', () => {
      range = pill.dataset.range;
      for (const p of document.querySelectorAll('.nw-pill')) {
        p.setAttribute('aria-pressed', String(p === pill));
      }
      chartStart = performance.now(); // only the chart changes, so only it is animated
      drawCards();
    });
  }
  // openForm(day) — opens the form on that day (undefined = today).
  const openForm = (day) => openEntryForm({
    accounts, categories: CATEGORIES, entries, day, onSaved: afterSave, onDeleted: afterDelete,
  });
  document.getElementById('btn-entry').addEventListener('click', () => openForm());
  document.getElementById('btn-history').addEventListener('click', () => {
    // Only your own days can be opened in the form.
    openHistory({ days, money, onPick: view === 'mine' ? openForm : null });
  });
  document.getElementById('btn-person').addEventListener('click', () => show(view === 'mine' ? 'other' : 'mine'));
  document.getElementById('btn-both').addEventListener('click', () => show(view === 'both' ? 'mine' : 'both'));
  window.addEventListener('resize', drawCards);
}

/*
 * show(next) — shows another net worth: 'mine', 'other' or 'both'.
 */
function show(next) {
  view = next;
  useEntries();
  animateCards();
}

/*
 * useEntries() — adds up again the saved values of the net worth shown now, and
 * updates what depends on them: the name under the total, the date badge, the +
 * and the two buttons in the bottom bar.
 */
function useEntries() {
  const mine = toDays(accounts, entries);
  const other = toDays(otherAccounts, otherEntries);
  days = { mine, other, both: addUp(mine, other) }[view];

  document.getElementById('nw-whose').textContent = names[view];
  // The badge near the total: the newest saved day, e.g. "30 dic 2026".
  const last = days.at(-1);
  document.getElementById('nw-last-badge').hidden = !last;
  document.getElementById('nw-last-day').textContent = last
    ? formatDate(last.day, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  // The + only on your own net worth, and only with a list of accounts to fill in.
  document.getElementById('btn-entry').hidden = view !== 'mine' || accounts.length === 0;
  // Filled pill = on.
  for (const [id, on] of [['btn-person', view === 'other'], ['btn-both', view === 'both']]) {
    const button = document.getElementById(id);
    button.classList.toggle('active', on);
    button.setAttribute('aria-pressed', String(on));
  }
}

/*
 * afterSave(rows) — called by the form after saving: the new values take
 * the place of the ones already saved for that day, if any, and the cards are redrawn.
 */
function afterSave(rows) {
  entries = [...entries.filter((entry) => entry.day !== rows[0].day), ...rows]
    .sort((a, b) => a.day.localeCompare(b.day));
  useEntries();
  animateCards(FORM_CLOSES);
}

/*
 * afterDelete(day) — called by the form after deleting a day: its values go
 * and the cards are redrawn. With no day left, everything is 0.
 */
function afterDelete(day) {
  entries = entries.filter((entry) => entry.day !== day);
  useEntries();
  animateCards(FORM_CLOSES);
}

/*
 * start() — runs once when the page opens (see the list at the top).
 */
async function start() {
  // 1. Texts in the chosen language; the title is the app's name
  //    ("Patrimonio", from core/js/apps.js).
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.title = `${app.name[lang]} · 00`;
  document.getElementById('page-title').textContent = app.name[lang];

  // 2. The access check (moves to another page if you may not be here).
  const { session, apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on this app.
  renderMenu(APP_ID, apps);

  // 4. Load the accounts, the values and who is logged in, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [accountRows, entryRows, me] = await withRetry(() =>
      Promise.all([loadAccounts(), loadEntries(), loadMyPerson()]));
    // The rows of both people arrive together: yours have your id.
    const isMine = (row) => row.user_id === session.user.id;
    const isOther = (row) => !isMine(row);
    accounts = accountRows.filter(isMine);
    entries = entryRows.filter(isMine);
    otherAccounts = accountRows.filter(isOther);
    otherEntries = entryRows.filter(isOther);
    names = me === 'cri'
      ? { mine: 'Cri', other: 'Nico', both: 'Nico + Cri' }
      : { mine: 'Nico', other: 'Cri', both: 'Nico + Cri' };
    document.getElementById('btn-person-name').textContent = t('nw.netWorthOf').replace('{name}', names.other);
    useEntries();
    // Nico gets his own main colours, as in the other apps (core/js/ui.js).
    setPerson(me);
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Show the bars and the cards instead of the loading circle (all at
  //    once, as in the calendar), then draw the cards (the chart
  //    needs the card to be visible, to know how wide it is), listen to taps.
  document.getElementById('nw-header').hidden = false;
  document.getElementById('nw-bottom-bar').hidden = false;
  showView('view-ready');
  animateCards();
  // The donut's labels are measured: again once the page's font has arrived
  // (the animations go on from where they were).
  document.fonts.ready.then(drawCards);
  listenToTaps();
}

start();
