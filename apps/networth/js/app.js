/*
 * =============================================================================
 * apps/networth/js/app.js — the logic of the Patrimonio page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/networth/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the items' amounts and notes and the saved months from the database
 *        (the items themselves are fixed, in js/items.js);
 *     3. draws the Total card: the total in big numbers and the chart of
 *        the saved months, split by category (js/chart.js), with the range pills (6M … Max);
 *     4. draws the Categories card: one bar per category, biggest first,
 *        with its share of the total (%) and its euros;
 *     5. draws the lines, one card per category, two cards per row
 *        (the category's total is only in the Categories card);
 *     6. opens the item form (js/item-form.js): tap a line to change
 *        its amount.
 *   Spec: docs/networth.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/items.js for the list of items,
 *     js/item-form.js for the item form,
 *     js/chart.js for the chart,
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
import { openItemForm } from './item-form.js';
import { drawAreaChart } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'networth';

// The 4 categories, in the order they're shown (docs/networth.md §3.3).
// Must match the "check" on nw_items.category in supabase/networth.sql.
const CATEGORIES = ['immobili', 'banche', 'portafoglio', 'previdenza'];

// The items of js/items.js, each with its name in the chosen
// language, its amount (0 until one is saved) and its note, if any: [{ key, category, share, amount, name, note }, …].
// Amounts and notes are filled in by start().
let items = ITEMS.map((item) => ({
  ...item, name: item.name[lang], amount: 0, note: null,
}));

// The saved months, oldest first: [{ month: '2026-11-01', net_worth: …, items: {…} }, …].
let months = [];

// The chart's range: how many months, '6', '12' (the default), '24', '36' or
// '60', or 'all'.
// The same values as the pills' data-range in index.html.
let range = '12';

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
 * itemLine(item, hasTwin) — builds one line of a category's card, in the
 * card's 2 columns:
 *   1. the name, a small grey "50%" tag when the item doesn't count 100%, and
 *      an "i" for the note, if any: tap it to read it (see listenToInfo);
 *   2. the value, "€ 12.345". Debts (negative amounts) look like the others.
 * hasTwin = another item of the card has the same name: then "100%" is shown
 * too, to tell them apart ("Conto 100%" and "Conto 50%").
 * The whole line is a <button> (tap = item form, see listenToTaps), so it
 * works with the keyboard and screen readers too. Inside a button only
 * <span>s are allowed; networth.css makes them behave like blocks. A button
 * can't contain another button, so with an "i" the line is a <div> with two
 * buttons: the name and the "i".
 * data-key = the item's key, to find it when tapped.
 */
function itemLine(item, hasTwin) {
  const tag = item.share !== 1 || hasTwin
    ? el('span', { className: 'nw-tag', textContent: `${item.share * 100}%` }) : null;
  const info = item.note ? el('button', { type: 'button', className: 'nw-info-btn', 'aria-label': item.note }, [
    el('i', { className: 'bi bi-info-circle', 'aria-hidden': 'true' }),
  ]) : null;
  const name = el('span', { className: 'nw-line-name', textContent: item.name });

  return el(info ? 'div' : 'button', {
    ...(info ? {} : { type: 'button' }),
    className: 'nw-line',
    'data-key': item.key,
  }, [
    el('span', { className: 'nw-line-main' }, [
      info ? el('button', { type: 'button', className: 'nw-line-open' }, [name]) : name,
      // The ' ' lets the tag and the "i" go on a new line after a long name,
      // always together (networth.css, .nw-line-extras).
      ...(tag || info ? [' ', el('span', { className: 'nw-line-extras' }, [tag, info].filter(Boolean))] : []),
    ]),
    el('span', { className: 'nw-line-value', textContent: money(item.amount) }),
  ]);
}

/*
 * drawItems() — (re)draws the lines: one card per category, in a
 * 2 x 2 grid of cards (networth.css, #nw-items). In each card, 2 columns:
 *   first row: the category's name (its total is in the Categories card);
 *   then one row per line: name | value (see itemLine).
 * All 4 cards are always there: an empty category shows only its name.
 */
function drawItems() {
  const box = document.getElementById('nw-items');
  box.replaceChildren(); // empty it first

  for (const category of CATEGORIES) {
    const lines = items.filter((item) => item.category === category);

    // True when another item of this card has the same name.
    const hasTwin = (item) => lines.some((other) => other !== item && other.name === item.name);

    box.append(el('div', { className: 'nw-card nw-cat-group' }, [
      el('h3', {
        className: `nw-cat-head cat-text-${category}`,
        textContent: t(`nw.cat.${category}`),
      }),
      ...lines.map((item) => itemLine(item, hasTwin(item))),
    ]));
  }
}

/*
 * drawCategories() — (re)draws the Categories card (docs/networth.md §3.3):
 *   - each category's value = the total of its lines, debts
 *     included (Immobili = home + mortgage), so the values add up to the
 *     net worth and the percentages to 100%;
 *   - one row per category, the biggest first: name, bar, percentage, euros.
 *     The biggest category's bar is full width, the others in proportion
 *     (colour: --color-nw-<category> in core/css/base.css).
 * A category below zero (more debts than assets) has only its name and
 * value, in red: no
 * bar and no percentage, and the others' percentages don't count it.
 * All 4 categories are always there: one worth 0 has the shortest bar (a
 * circle, networth.css), 0% and € 0.
 */
function drawCategories() {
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
  // the ones worth 0 have no percents[i]: 0%.
  const percents = percentages(parts.filter((part) => part.value > 0).map((part) => part.value));
  parts.forEach((part, i) => {
    const isNegative = part.value < 0;
    list.append(el('li', { className: 'nw-cat-row' }, [
      el('span', {
        className: 'nw-cat-name' + (isNegative ? ' is-negative' : ''),
        textContent: t(`nw.cat.${part.category}`),
      }),
      // The bar only repeats the percentage: hidden from screen readers.
      el('span', { 'aria-hidden': 'true' }, isNegative ? [] : [
        el('span', {
          className: `nw-cat-fill cat-${part.category}`,
          style: `width: ${part.value ? (part.value / parts[0].value) * 100 : 0}%`,
        }),
      ]),
      el('span', { className: 'nw-cat-percent', textContent: isNegative ? '' : `${percents[i] ?? 0}%` }),
      el('span', {
        className: 'nw-cat-euro' + (isNegative ? ' is-negative' : ''),
        textContent: money(part.value),
      }),
    ]));
  });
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
 */
function drawTotal() {
  document.getElementById('nw-total-big').textContent = money(totalOf(items));
  const rows = chartMonths().map((row) => ({ ...row, parts: partsOf(row) }));
  drawAreaChart(document.getElementById('nw-chart'), rows, [...CATEGORIES, 'other']);
}

/*
 * putAmount(key, amount) — a new amount was saved in the item form: puts it in
 * its item and redraws the cards.
 */
function putAmount(key, amount) {
  items = items.map((item) => (item.key === key ? { ...item, amount } : item));
  drawItems();
  drawTotal();
  drawCategories();
}

/*
 * listenToInfo() — tap an "i" in the lines: its note appears above it in
 * a small label (a Bootstrap "tooltip", as for the calendar's garbage icons).
 * Tap the "i" again or anywhere else = the label goes away.
 */
function listenToInfo() {
  let shown = null; // { icon, tooltip } on screen now, if any
  document.addEventListener('click', (e) => {
    const icon = e.target.closest('.nw-info-btn');
    const before = shown;
    if (before) {
      before.tooltip.dispose();
      shown = null;
    }
    if (icon && icon !== before?.icon) {
      const tooltip = new window.bootstrap.Tooltip(icon, {
        title: icon.getAttribute('aria-label'), // its text, see itemLine
        trigger: 'manual',
        customClass: 'nw-info-label',
        animation: false,          // so it can be removed at once
      });
      tooltip.show();
      shown = { icon, tooltip };
    }
  });
}

/*
 * listenToTaps() — connects the taps on the page to what they do:
 *   - a line → the item form, to change its amount;
 *   - the range pills (6M … Max) → change the chart's range;
 *   - the window changes size (e.g. the phone is turned) → redraw the chart
 *     at the new width.
 * One listener on the whole card catches taps on every line ("closest"
 * finds the line even if the tap landed on its name or value).
 * Called once, when the page is ready.
 */
function listenToTaps() {
  listenToInfo();
  document.getElementById('nw-items').addEventListener('click', (e) => {
    if (e.target.closest('.nw-info-btn')) return; // the "i": see listenToInfo
    const line = e.target.closest('.nw-line');
    if (!line) return;
    const item = items.find((i) => i.key === line.dataset.key);
    openItemForm({ item, onSaved: putAmount });
  });
  for (const pill of document.querySelectorAll('.nw-pill')) {
    pill.addEventListener('click', () => {
      range = pill.dataset.range;
      for (const p of document.querySelectorAll('.nw-pill')) {
        p.setAttribute('aria-pressed', String(p === pill));
      }
      drawTotal();
    });
  }
  window.addEventListener('resize', drawTotal);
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

  // 4. Load the amounts and notes, the months and who is logged in, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [itemData, monthRows, me] = await withRetry(() =>
      Promise.all([loadItemData(), loadMonths(), loadMyPerson()]));
    items = items.map((item) => ({ ...item, ...itemData[item.key] }));
    months = monthRows;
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
  drawItems();
  drawTotal();
  drawCategories();
  listenToTaps();
}

start();
