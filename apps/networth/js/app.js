/*
 * =============================================================================
 * apps/networth/js/app.js — the logic of the Patrimonio page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/networth/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the items' amounts and the saved months from the database
 *        (the items themselves are fixed, in js/items.js);
 *     3. draws the Total card: the total in big numbers and the chart of
 *        the saved months, split by category (js/chart.js), with the range pills (6M … Max);
 *     4. draws the Categories card: a donut chart, one slice per category,
 *        with its share of the total (%) and its euros.
 *   The single items are not shown: they're only used to work out the totals.
 *   For now nothing can be typed in: the app only shows the data.
 *   Spec: docs/networth.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/items.js for the list of items,
 *     js/chart.js for the chart,
 *     js/sample.js for the made-up numbers shown while the database is empty,
 *     js/strings.js for this app's texts.
 *
 * HOW THE TOTALS ARE COUNTED (docs/networth.md §3.4)
 *   Each line counts as amount × share:
 *     share 1   → all of it;
 *     share 0.5 → half (the shared account).
 *   Debts (the mortgage) are negative amounts, so they lower the total.
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { showView, renderMenu, el, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadItemData, loadMonths, loadMyPerson } from './db.js';
import { ITEMS } from './items.js';
import { SAMPLE_AMOUNTS, sampleMonths } from './sample.js';
import { drawAreaChart, drawDonut } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'networth';

// The 4 categories, in the order they're shown (docs/networth.md §3.3).
// Must match the "check" on nw_items.category in supabase/networth.sql.
const CATEGORIES = ['immobili', 'banche', 'portafoglio', 'previdenza'];

// The items of js/items.js, each with its amount (0 until one is saved):
// [{ key, category, share, amount, … }, …]. Amounts are filled in by start().
let items = ITEMS.map((item) => ({ ...item, amount: 0 }));

// The saved months, oldest first: [{ month: '2026-11-01', net_worth: …, items: {…} }, …].
let months = [];

// The chart's range: how many months, '6', '12' (the default), '24', '36' or
// '60', or 'all'.
// The same values as the pills' data-range in index.html.
let range = '12';

// When the screen is taller than the two cards need, how much of the extra height
// goes to the chart: 0.7 = 70%; the rest (30%) goes to the donut.
const CHART_SHARE = 0.7;

// Number format, the Italian way: whole euros, e.g. 123456.78 → "123.457".
// useGrouping 'always' = put the dot also in 4-digit numbers ("1.234"):
// by default Italian leaves them as "1234".
const EURO = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });

/*
 * money(amount) — an amount as shown on the page: "€ 12.345", or
 * "€ -12.345" for a debt.
 */
function money(amount) {
  return `€ ${EURO.format(amount)}`;
}

/*
 * counted(item) — how much one line adds to the totals: amount × share
 * (see "HOW THE TOTALS ARE COUNTED" at the top).
 */
function counted(item) {
  return item.amount * item.share;
}

/*
 * totalOf(lines) — the sum of what the lines count (see counted): the net
 * worth of all the lines, or the subtotal of one category.
 */
function totalOf(lines) {
  return lines.reduce((sum, item) => sum + counted(item), 0);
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
 *   - each category's value = the total of its lines, debts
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
      value: totalOf(items.filter((item) => item.category === category)),
    }))
    .sort((a, b) => b.value - a.value);

  // The categories above zero come first, so percents[i] belongs to parts[i];
  // the ones worth 0 have no slice: 0%.
  const percents = percentages(parts.filter((part) => part.value > 0).map((part) => part.value));
  const shown = parts.filter((part) => part.value > 0)
    .map((part, i) => ({ ...part, percent: `${percents[i]}%`, euros: money(part.value) }));
  drawDonut(document.getElementById('nw-donut'), shown, extra);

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
 * chartMonths() — the months the chart shows for the chosen range:
 *   'all'       → every saved month;
 *   '6', '12' … → that many months, up to the newest saved one (e.g. '12':
 *                 dec 25 … nov 26). With fewer saved months, the ones there are.
 * With no saved months at all: that many months up to this one ('all' = 12),
 * each worth 0, so the chart is there from the start.
 * Months are 'YYYY-MM-01' strings, so comparing them as text works.
 */
function chartMonths() {
  if (months.length === 0) {
    const [year, month] = today().split('-').map(Number);
    const count = range === 'all' ? 12 : Number(range);
    // n = a month counted from year 0, from the oldest one to this one.
    return Array.from({ length: count }, (_, i) => {
      const n = year * 12 + (month - 1) - count + 1 + i;
      return { month: `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}-01`, net_worth: 0, items: {} };
    });
  }
  if (range === 'all') return months;
  const [year, month] = months.at(-1).month.split('-').map(Number);
  // The first month, counting the months from year 0: the newest one, minus
  // "range" months, plus one (both ends are shown).
  const n = year * 12 + (month - 1) - Number(range) + 1;
  const first = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}-01`;
  return months.filter((row) => row.month >= first);
}

/*
 * partsOf(row) — one saved month split by category, for the chart:
 * { banche: 1234, immobili: …, other: … }.
 * A month stores the value of each item by its key (js/items.js), not its
 * category, so each key is looked up in the list. What can't be placed goes in
 * "other" (grey on the chart): items since removed from the list. So the parts
 * always add up to net_worth.
 */
function partsOf(row) {
  const categoryOf = new Map(items.map((item) => [item.key, item.category]));
  const parts = {};
  let placed = 0;
  for (const [key, value] of Object.entries(row.items ?? {})) {
    const category = categoryOf.get(key);
    const amount = Number(value);
    if (!category || !Number.isFinite(amount)) continue;
    parts[category] = (parts[category] ?? 0) + amount;
    placed += amount;
  }
  // Less than 1 euro is only rounding, not a missing part.
  const rest = row.net_worth - placed;
  if (Math.abs(rest) >= 1) parts.other = rest;
  return parts;
}

/*
 * drawTotal() — (re)draws the Total card: the total in big numbers
 * and the chart for the chosen range.
 * With no saved months, the chart is empty, at 0 (see chartMonths).
 * Input: extra — how many pixels taller to draw the chart (see drawCards).
 */
function drawTotal(extra = 0) {
  document.getElementById('nw-total-big').textContent = money(totalOf(items));
  const rows = chartMonths().map((row) => ({ ...row, parts: partsOf(row) }));
  drawAreaChart(document.getElementById('nw-chart'), rows, [...CATEGORIES, 'other'], extra);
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
 * listenToTaps() — connects the taps on the page to what they do:
 *   - the range pills (6M … Max) → change the chart's range;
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
      drawCards();
    });
  }
  window.addEventListener('resize', drawCards);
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
  const { apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on this app.
  renderMenu(APP_ID, apps);

  // 4. Load the amounts, the months and who is logged in, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [itemData, monthRows, me] = await withRetry(() =>
      Promise.all([loadItemData(), loadMonths(), loadMyPerson()]));
    items = items.map((item) => ({ ...item, ...itemData[item.key] }));
    months = monthRows;
    // Nothing in the database yet: made-up numbers, with a label saying so.
    if (months.length === 0 && items.every((item) => !item.amount)) {
      items = items.map((item) => ({ ...item, amount: SAMPLE_AMOUNTS[item.key] ?? 0 }));
      months = sampleMonths(today());
      document.getElementById('nw-sample').hidden = false;
    }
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
  drawCards();
  // The donut's labels are measured: again once the page's font has arrived.
  document.fonts.ready.then(drawCards);
  listenToTaps();
}

start();
