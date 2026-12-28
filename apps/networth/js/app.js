/*
 * =============================================================================
 * apps/networth/js/app.js — the logic of the Patrimonio page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/networth/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the snapshot lines and the saved months from the database;
 *     3. draws the Total card: the total in big numbers and the chart of
 *        the saved months, split by category (js/chart.js), with the range pills (6M … Max);
 *     4. draws the Categories card: one bar per category, biggest first,
 *        with its share of the total (%) and its euros;
 *     5. draws the lines, one card per category, two cards per row, each
 *        with its subtotal;
 *     6. opens the item form (js/item-form.js): tap a line to change or
 *        delete it, + in the top bar to add one;
 *     7. draws the Storico card (saved months, newest first); tap a month
 *        → the month form (js/month-form.js); ⋮ → Salva mese saves the
 *        current snapshot as this month (asks before replacing it).
 *   Spec: docs/networth.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/item-form.js for the item form,
 *     js/chart.js for the chart,
 *     js/strings.js for this app's texts.
 *
 * HOW THE TOTALS ARE COUNTED (docs/networth.md §3.4)
 *   Each line counts as amount × share:
 *     share 1   → all of it;
 *     share 0.5 → half (the shared account);
 *     share 0   → nothing (info line, e.g. an interest rate, shown in grey).
 *   Debts (the mortgage) are negative amounts, so they lower the total.
 * =============================================================================
 */

import { requirePage, isNetworkError } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { showView, renderMenu, el, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadItems, loadMonths, loadMyPerson, saveMonth } from './db.js';
import { openItemForm } from './item-form.js';
import { openMonthForm } from './month-form.js';
import { drawAreaChart } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'networth';

// The 4 categories, in the order they're shown (docs/networth.md §3.3).
// Must match the "check" on nw_items.category in supabase/networth.sql.
const CATEGORIES = ['immobili', 'banche', 'portafoglio', 'previdenza'];

// The snapshot lines, as loaded from the database, kept in "sort" order
// (see bySort).
let items = [];

// The saved months, oldest first: [{ month: '2026-11-01', net_worth: …, items: {…} }, …].
let months = [];

// The chart's range: how many months, '6', '12' (the default), '24', '36' or
// '60', or 'all'.
// The same values as the pills' data-range in index.html.
let range = '12';

/*
 * bySort(a, b) — the order of the lines inside a category: by their "sort"
 * number, then by id (= the order they were added). The same order as
 * loadItems() in js/db.js, so a saved line goes back to its place.
 */
function bySort(a, b) {
  return a.sort - b.sort || a.id - b.id;
}

// Number formats, the Italian way (dot for thousands, comma for decimals):
//   EURO — whole euros, e.g. 123456.78 → "123.457";
//   INFO — info lines, 2 decimals, e.g. 2.8 → "2,80".
// useGrouping 'always' = put the dot also in 4-digit numbers ("1.234"):
// by default Italian leaves them as "1234".
const EURO = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
const INFO = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
 * itemLine(item, infos, hasTwin) — builds one line of a category's card, in the card's 2
 * columns:
 *   1. the name (+ a small grey "50%" or "info" tag when the line doesn't
 *      count 100%), then an "i" for the note, if any: tap it to read it;
 *   2. the value — "€ 12.345" or for info lines
 *      a plain number without € ("2,80").
 * Debts (negative amounts) look like the other lines. Info lines (share 0)
 * are all grey (class "is-info", networth.css).
 * hasTwin = another line of the card has the same name: then "100%" is shown
 * too, to tell them apart ("Conto 100%" and "Conto 50%").
 * infos = the info lines about this one (see splitInfo), e.g. the mortgage's
 * rate: they become an "i" after the name; tap it = a small label, "Tasso: 2,80"
 * (see infoText and listenToInfo). A button can't contain another button,
 * so then the line is a <div> with two buttons: the name and the "i".
 * The whole line is a <button> (tap = item form, see listenToTaps), so it
 * works with the keyboard and screen readers too. Inside a button only
 * <span>s are allowed; networth.css makes them behave like blocks.
 * data-id = the line's id, to find it when tapped.
 */
function itemLine(item, infos = [], hasTwin = false) {
  const isInfo = item.share === 0;

  // The small tag after the name: "50%" for half lines, "info" for info lines,
  // "100%" only next to a line with the same name.
  let tag = null;
  if (isInfo) tag = el('span', { className: 'nw-tag', textContent: t('nw.info') });
  else if (item.share !== 1 || hasTwin) tag = el('span', { className: 'nw-tag', textContent: `${item.share * 100}%` });

  const value = isInfo ? INFO.format(item.amount) : money(item.amount);

  const name = el('span', { className: 'nw-line-name', textContent: item.name });
  // The labels behind the "i"s: the note first, then the info lines. "id" = the
  // line whose form opens when you tap the label (see listenToInfo).
  const labels = [
    ...(item.note ? [{ id: item.id, text: item.note }] : []),
    ...infos.map((info) => ({ id: info.id, text: infoText(info, item) })),
  ];
  const hasInfo = labels.length > 0;

  return el(hasInfo ? 'div' : 'button', {
    ...(hasInfo ? {} : { type: 'button' }),
    className: 'nw-line' + (isInfo ? ' is-info' : ''),
    'data-id': String(item.id),
  }, [
    el('span', { className: 'nw-line-main' }, [
      hasInfo ? el('button', { type: 'button', className: 'nw-line-open' }, [name]) : name,
      // The ' ' lets the tag go on a new line after a long name; the "i" stays
      // next to the tag.
      ...(tag ? [' ', tag] : []),
      ...labels.map((label) => el('button', {
        type: 'button',
        className: 'nw-info-btn',
        'data-info': String(label.id),
        'aria-label': label.text,
      }, [el('i', { className: 'bi bi-info-circle', 'aria-hidden': 'true' })])),
    ]),
    el('span', { className: 'nw-line-value', textContent: value }),
  ]);
}

/*
 * wordsOf(name) — the words of a name that say something: at least 4 letters,
 * in small letters. "Tasso del mutuo" → ["tasso", "mutuo"].
 */
function wordsOf(name) {
  return name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
}

/*
 * infoText(info, owner) — the label of an "i": what the info line says about
 * its owner (the line it belongs to, see splitInfo), short, e.g. "Tasso: 2,80".
 * The words already in the owner's name and the short ones are left out:
 * "Tasso del mutuo" next to "Mutuo" → "Tasso". If nothing is left: the whole name.
 */
function infoText(info, owner) {
  const known = wordsOf(owner.name);
  const words = wordsOf(info.name).filter((w) => !known.includes(w)).join(' ');
  const name = words ? words[0].toUpperCase() + words.slice(1) : info.name;
  return `${name}: ${INFO.format(info.amount)}`;
}

/*
 * splitInfo(lines) — finds which info lines (share 0) of a category belong to
 * another line, by NAME: "Tasso del mutuo" goes with "Mutuo", because they
 * share the word "mutuo" (words under 4 letters and capitals don't count).
 * The line sharing the most words wins; with none, or two equally good, the
 * info line stays a line of its own.
 * Returns { shown: the lines to draw, infosOf: Map(line → its info lines) }.
 */
function splitInfo(lines) {
  const normal = lines.filter((item) => item.share !== 0);
  const infosOf = new Map();
  const shown = lines.filter((info) => {
    if (info.share !== 0) return true;
    const words = new Set(wordsOf(info.name));
    const scores = normal.map((item) => wordsOf(item.name).filter((w) => words.has(w)).length);
    const best = Math.max(0, ...scores);
    if (best === 0 || scores.filter((s) => s === best).length > 1) return true;
    const owner = normal[scores.indexOf(best)];
    infosOf.set(owner, [...(infosOf.get(owner) ?? []), info]);
    return false;
  });
  return { shown, infosOf };
}

/*
 * drawItems() — (re)draws the lines: one card per category, in a
 * 2 x 2 grid of cards (networth.css, #nw-items). In each card, 2 columns:
 *   first row: the category's name | its subtotal;
 *   then one row per line: name | value (see itemLine).
 * Empty categories are skipped. With no lines at all: "Nessuna voce."
 */
function drawItems() {
  const box = document.getElementById('nw-items');
  box.replaceChildren(); // empty it first

  if (items.length === 0) {
    box.append(el('div', { className: 'nw-card' }, [
      el('p', { className: 'nw-empty', textContent: t('nw.empty') }),
    ]));
    return;
  }

  for (const category of CATEGORIES) {
    const lines = items.filter((item) => item.category === category);
    if (lines.length === 0) continue;

    // Subtotal of this category (info lines add 0, half lines half).
    const subtotal = totalOf(lines);
    // Info lines about another line become its "i".
    const { shown, infosOf } = splitInfo(lines);
    // True when another line shown in this card has the same name.
    const hasTwin = (item) => shown.some((other) => other !== item && other.name === item.name);

    box.append(el('div', { className: 'nw-card nw-cat-group' }, [
      el('h3', {
        className: `nw-cat-head cat-text-${category}` + (subtotal < 0 ? ' is-negative' : ''),
        textContent: t(`nw.cat.${category}`),
      }),
      el('div', {
        className: `nw-subtotal cat-text-${category}` + (subtotal < 0 ? ' is-negative' : ''),
        textContent: money(subtotal),
      }),
      ...shown.map((item) => itemLine(item, infosOf.get(item), hasTwin(item))),
    ]));
  }
}

/*
 * drawCategories() — (re)draws the Categories card (docs/networth.md §3.3):
 *   - each category's value = its subtotal in its lines card, debts
 *     included (Immobili = home + mortgage), so the values add up to the
 *     net worth and the percentages to 100%;
 *   - one row per category, the biggest first: name, bar, percentage, euros.
 *     The biggest category's bar is full width, the others in proportion
 *     (colour: --color-nw-<category> in core/css/base.css).
 * A category below zero (more debts than assets) has only its name and
 * value, in red: no
 * bar and no percentage, and the others' percentages don't count it.
 * Categories worth 0 are left out. With nothing to show: a message.
 */
function drawCategories() {
  const list = document.getElementById('nw-cat-list');
  list.replaceChildren();

  // [{ category, value }] for the categories worth something, biggest first.
  const parts = CATEGORIES
    .map((category) => ({
      category,
      value: totalOf(items.filter((item) => item.category === category)),
    }))
    .filter((part) => part.value !== 0)
    .sort((a, b) => b.value - a.value);

  if (parts.length === 0) {
    list.append(el('li', { className: 'nw-empty', textContent: t('nw.empty') }));
    return;
  }

  // The categories above zero come first, so percents[i] belongs to parts[i].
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
          style: `width: ${(part.value / parts[0].value) * 100}%`,
        }),
      ]),
      el('span', { className: 'nw-cat-percent', textContent: isNegative ? '' : `${percents[i]}%` }),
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
 * Months are 'YYYY-MM-01' strings, so comparing them as text works.
 */
function chartMonths() {
  if (range === 'all' || months.length === 0) return months;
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
 * A month stores the value of each line by NAME ("items"), not its category,
 * so each name is looked up among today's lines (capitals and spaces at the
 * ends don't matter). What can't be placed goes in "other" (grey on the
 * chart): months with only the total, lines since renamed or deleted, and
 * a net worth corrected by hand. So the parts always add up to net_worth.
 */
function partsOf(row) {
  const key = (name) => name.trim().toLowerCase();
  const categoryOf = new Map(items.map((item) => [key(item.name), item.category]));
  const parts = {};
  let placed = 0;
  for (const [name, value] of Object.entries(row.items ?? {})) {
    const category = categoryOf.get(key(name));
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
 * With no saved months, a short message instead of the chart.
 */
function drawTotal() {
  document.getElementById('nw-total-big').textContent = money(totalOf(items));
  document.getElementById('nw-chart-empty').hidden = months.length > 0;
  const rows = chartMonths().map((row) => ({ ...row, parts: partsOf(row) }));
  drawAreaChart(document.getElementById('nw-chart'), rows, [...CATEGORIES, 'other']);
}

/*
 * monthLabel(month) — '2026-11-01' → "novembre 2026" (Storico lines and messages).
 */
function monthLabel(month) {
  return formatDate(month, { month: 'long', year: 'numeric' });
}

/*
 * drawHistory() — (re)draws the Storico card: one line per saved month,
 * newest first, "novembre 2026 … € 123.456". Each line is a <button>
 * (tap = month form, see listenToTaps) with the month in data-month.
 */
function drawHistory() {
  const box = document.getElementById('nw-history');
  box.replaceChildren();
  if (months.length === 0) {
    box.append(el('p', { className: 'nw-empty', textContent: t('nw.noMonths') }));
    return;
  }
  for (const row of [...months].reverse()) {
    box.append(el('button', { type: 'button', className: 'nw-line', 'data-month': row.month }, [
      el('span', { className: 'nw-line-main nw-line-name', textContent: monthLabel(row.month) }),
      el('span', {
        className: 'nw-line-value' + (row.net_worth < 0 ? ' is-negative' : ''),
        textContent: money(row.net_worth),
      }),
    ]));
  }
}

/*
 * putMonth(row) — puts a saved month into "months" (replacing the old copy
 * of the same month), keeps them oldest first, and redraws the chart and
 * Storico. Used after Salva mese and after the month form saves.
 */
function putMonth(row) {
  months = months.filter((m) => m.month !== row.month).concat(row)
    .sort((a, b) => a.month.localeCompare(b.month));
  drawTotal();
  drawHistory();
}

/*
 * snapshotItems() — what "Salva mese" stores for each line: its name and
 * what it counts (amount × share), e.g. { "Conto": 1234.56, "Mutuo": -70000 }.
 * Info lines (they count 0) are left out. Two lines with the same name are
 * added together. Rounded to cents, like the database.
 */
function snapshotItems() {
  const values = {};
  for (const item of items) {
    if (item.share === 0) continue;
    values[item.name] = Math.round(((values[item.name] ?? 0) + counted(item)) * 100) / 100;
  }
  return values;
}

/*
 * saveThisMonth() — "⋮ → Salva mese" (docs/networth.md §3.5): stores the
 * current total and line values as THIS month's row.
 * If this month is already saved, it first asks (a message with a
 * "Sovrascrivi" button, never the browser's confirm() box); nothing is
 * changed unless you tap it.
 */
function saveThisMonth() {
  const month = `${today().slice(0, 7)}-01`;   // '2026-12-16' → '2026-12-01'
  const label = monthLabel(month);

  const doSave = async () => {
    try {
      const saved = await saveMonth({ month, net_worth: Math.round(totalOf(items) * 100) / 100, items: snapshotItems() });
      putMonth(saved);
      showToast(t('nw.monthSaved').replace('{month}', label));
    } catch (error) {
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    }
  };

  if (months.some((m) => m.month === month)) {
    showToast(t('nw.monthExists').replace('{month}', label), {
      actionLabel: t('nw.overwrite'), onAction: doSave, keep: true,
    });
  } else {
    doSave();
  }
}

/*
 * formCallbacks() — what the item form needs from this page: the "sort"
 * number for a new line (after all the others, so it goes last in its
 * category), and what to do after a save or a delete (update the line in
 * memory and redraw the card).
 */
function formCallbacks() {
  return {
    nextSort: Math.max(0, ...items.map((item) => item.sort)) + 1,
    onSaved: (saved) => {
      items = items.filter((item) => item.id !== saved.id).concat(saved).sort(bySort);
      drawItems();
      drawTotal();
      drawCategories();
    },
    onDeleted: (gone) => {
      items = items.filter((item) => item.id !== gone.id);
      drawItems();
      drawTotal();
      drawCategories();
    },
  };
}

/*
 * listenToInfo() — tap an "i" in the lines: its note or info line appears above it in
 * a small label (a Bootstrap "tooltip", as for the calendar's garbage icons).
 * Tap the label = the item form, to change the note or info line; tap the
 * "i" again or anywhere else = the label goes away.
 */
function listenToInfo() {
  let shown = null; // { icon, tooltip } on screen now, if any
  document.addEventListener('click', (e) => {
    const icon = e.target.closest('.nw-info-btn');
    const label = e.target.closest('.nw-info-label');
    const before = shown;
    if (before) {
      before.tooltip.dispose();
      shown = null;
    }
    if (before && label) {
      const item = items.find((i) => i.id === Number(before.icon.dataset.info));
      if (item) openItemForm({ item, ...formCallbacks() });
    } else if (icon && icon !== before?.icon) {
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
 *   - a line → the item form, to change or delete it;
 *   - + in the top bar → the item form, empty, to add a line;
 *   - the range pills (6M … Max) → change the chart's range;
 *   - a month in Storico → the month form; ⋮ → Salva mese;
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
    const item = items.find((i) => i.id === Number(line.dataset.id));
    openItemForm({ item, ...formCallbacks() });
  });
  document.getElementById('btn-add-item').addEventListener('click', () => {
    openItemForm(formCallbacks());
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

  document.getElementById('nw-history').addEventListener('click', (e) => {
    const line = e.target.closest('.nw-line');
    if (!line) return;
    const row = months.find((m) => m.month === line.dataset.month);
    openMonthForm({
      row,
      onSaved: putMonth,
      onDeleted: (gone) => {
        months = months.filter((m) => m.month !== gone.month);
        drawTotal();
        drawHistory();
      },
    });
  });
  document.getElementById('btn-save-month').addEventListener('click', saveThisMonth);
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

  // 4. Load the lines, the months and who is logged in, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [itemRows, monthRows, me] = await withRetry(() =>
      Promise.all([loadItems(), loadMonths(), loadMyPerson()]));
    items = itemRows;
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
  drawHistory();
  listenToTaps();
}

start();
