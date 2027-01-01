/*
 * =============================================================================
 * apps/chfeur/js/chart.js — the chart of the Exchange rate card
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Draws how many euros one franc was worth, or how many francs one euro was
 *   worth, day by day (docs/chfeur.md §3.2):
 *   one line, values on the left, dates at the bottom. Touching the chart (or
 *   sliding a finger, moving the mouse, the ← → keys) shows a thin line and a
 *   small box with that day's rate.
 *   Each day with a conversion done has a thin vertical line, from
 *   the bottom up to the rate's line.
 *   The left axis does NOT start from 0: the rate moves by a few cents, and
 *   from 0 the line would look flat.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   It has the look of Patrimonio's chart: the small drawing functions come from
 *   apps/networth/js/chart.js (the words "SVG" and "namespace" are explained
 *   there), the styles from apps/networth/networth.css.
 *   apps/chfeur/js/app.js calls drawRateChart().
 * =============================================================================
 */

import { daysBetween } from '../../../core/js/dates.js';
import { t } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';
import { svg, play, niceStep, axisDates, dateLabel, FULL_DATE } from '../../networth/js/chart.js';
import { VALUES } from './rates.js';

// Sizes in pixels, the same as Patrimonio's chart, except the height (75% of it).
const HEIGHT = 180;        // the whole chart. To make it taller, change this
const AXIS_W = 36;         // room on the left for "1,08"
const RIGHT = 14;          // room on the right for half of the last date
const LABELS_H = 20;       // room at the bottom for the dates
const TOP = 8;             // a little air above the highest value
const LINE_TIME = 1000;    // the animation, in milliseconds (1000 = 1 second)

// A rate the Italian way, always 4 decimals: "1,0753".
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/*
 * axisValues(min, max) — the round values to write on the left, from just below
 * the lowest rate to just above the highest, e.g. [1.04, 1.06, 1.08].
 */
export function axisValues(min, max) {
  const step = niceStep(max - min || 0.04);
  // The tiny 1e-9 corrects the computer's rounding: 1.08 / 0.02 may give 54.00000001.
  const from = Math.floor(min / step + 1e-9);
  const to = Math.max(Math.ceil(max / step - 1e-9), from + 1);
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}

/*
 * placeOnLine(day, rates, field) — the point of the rate's line on a given day.
 * Inputs: day   — '2026-12-26'; rates — the days drawn, oldest first;
 *         field — which value is drawn ('chfInEur' or 'eurInChf').
 * Returns { day, value }, or null when the day is before the ones drawn.
 * A day without a rate (weekend, holiday) is placed in proportion between the days
 * around it. A day after the newest rate (e.g. today, before 16:00) is placed on it.
 */
function placeOnLine(day, rates, field) {
  if (day < rates[0].day) return null;
  const after = rates.find((rate) => rate.day >= day) ?? rates.at(-1);
  if (after.day <= day) return { day: after.day, value: after[field] };
  const before = rates[rates.indexOf(after) - 1];
  const part = daysBetween(before.day, day) / daysBetween(before.day, after.day);
  return { day, value: before[field] + (after[field] - before[field]) * part };
}

/*
 * drawRateChart(box, rates, main, doneDays, startedAt) — draws the chart inside "box", replacing
 * what was there.
 * Inputs: box       — the element to draw in (its width decides the chart's width);
 *         rates     — the days to show, oldest first (js/rates.js);
 *         main      — 'eur' (1 CHF in euros) or 'chf' (1 EUR in francs);
 *         doneDays  — the days with a conversion done, each once;
 *         startedAt — when the animation started (performance.now()); left out =
 *                     no animation.
 * Called by app.js when the page opens, when the range, the currency or
 * the conversions change and when the window changes size.
 */
export function drawRateChart(box, rates, main, doneDays, startedAt = -Infinity) {
  // The value to draw, then the other one (only in the small box).
  const shown = [VALUES[main], VALUES[main === 'eur' ? 'chf' : 'eur']];
  const width = box.clientWidth;
  const right = width - RIGHT;
  const plotW = right - AXIS_W;
  const bottom = HEIGHT - LABELS_H;

  // 1. Where a value and a day go: y(value) and x(day), in pixels.
  const values = rates.map((rate) => rate[shown[0].field]);
  const axis = axisValues(Math.min(...values), Math.max(...values));
  const [lo, hi] = [axis[0], axis.at(-1)];
  const y = (value) => TOP + (bottom - TOP) * (1 - (value - lo) / (hi - lo));
  const first = rates[0].day;
  const last = rates.at(-1).day;
  const perDay = plotW / Math.max(1, daysBetween(first, last));
  const x = (day) => AXIS_W + daysBetween(first, day) * perDay;
  const xs = rates.map((rate) => x(rate.day));

  // The chart can be reached with the keyboard (tabindex 0); its name for
  // screen readers says what it is and the newest rate.
  const chart = svg('svg', {
    width, height: HEIGHT, class: 'nw-chart-svg ce-chart-svg', tabindex: 0, role: 'img',
    'aria-label': `${t(`ce.chart.${main}`)}. ${dateLabel(last, FULL_DATE)}: ${shown[0].sign} ${RATE.format(values.at(-1))}`,
  });

  // 2. The faint horizontal lines and their values on the left: 2 decimals,
  //    or 3 when the values are very close to each other.
  const decimals = axis[1] - axis[0] < 0.0099 ? 3 : 2;
  const format = new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  for (const value of axis) {
    chart.append(svg('line', { x1: AXIS_W, x2: right, y1: y(value), y2: y(value), class: 'nw-grid' }));
    const label = svg('text', { x: AXIS_W - 6, y: y(value) + 4, class: 'nw-axis', 'text-anchor': 'end' });
    label.textContent = format.format(value);
    chart.append(label);
  }

  // 3. The dates, as many as fit.
  for (const { day, text } of axisDates(first, last, perDay)) {
    const label = svg('text', { x: x(day), y: HEIGHT - 4, class: 'nw-axis', 'text-anchor': 'middle' });
    label.textContent = text;
    chart.append(label);
  }

  // 4. A vertical line on each day with a conversion, from the bottom up to the
  //    rate, and over them the line of the rate. They are in one group, so the
  //    animation (7.) uncovers them together.
  const line = svg('path', {
    d: `M${values.map((value, i) => `${xs[i].toFixed(1)},${y(value).toFixed(1)}`).join('L')}`, class: 'ce-line',
  });
  const lines = svg('g', {});
  for (const day of doneDays) {
    const place = placeOnLine(day, rates, shown[0].field);
    if (!place) continue;
    const at = x(place.day);
    lines.append(svg('line', { x1: at, x2: at, y1: bottom, y2: y(place.value), class: 'ce-done' }));
  }
  lines.append(line);
  chart.append(lines);

  // 5. The chosen day: a thin vertical line, a dot on the rate and the box with
  //    the values. All hidden at first.
  const cursor = svg('line', { y1: TOP, y2: bottom, class: 'nw-cursor', visibility: 'hidden' });
  const dot = svg('circle', { r: 4, class: 'ce-dot', visibility: 'hidden' });
  chart.append(cursor, dot);
  const tooltip = el('div', { className: 'nw-tooltip', role: 'status' });
  tooltip.hidden = true;
  let current = -1; // the day shown now (-1 = none)

  // select(i) — shows day i. The box sits on the side with more room.
  const select = (i) => {
    if (i === current) return;
    current = i;
    cursor.setAttribute('x1', String(xs[i]));
    cursor.setAttribute('x2', String(xs[i]));
    dot.setAttribute('cx', String(xs[i]));
    dot.setAttribute('cy', String(y(values[i])));
    for (const mark of [cursor, dot]) mark.setAttribute('visibility', 'visible');
    tooltip.replaceChildren(
      el('div', { className: 'nw-tooltip-head', textContent: dateLabel(rates[i].day, FULL_DATE) }),
      ...shown.map(({ name, sign, field }) => el('div', { className: 'nw-tooltip-line' }, [
        el('span', { textContent: name }), el('span', { textContent: `${sign} ${RATE.format(rates[i][field])}` }),
      ])),
    );
    tooltip.hidden = false;
    const wanted = xs[i] < width / 2 ? xs[i] + 8 : xs[i] - 8 - tooltip.offsetWidth;
    tooltip.style.left = `${Math.min(Math.max(0, wanted), width - tooltip.offsetWidth)}px`;
    tooltip.style.top = `${(TOP + bottom - tooltip.offsetHeight) / 2}px`;
  };

  // 6. A finger or the mouse: the day closest to it. Sliding up and down still
  //    scrolls the page (networth.css, .nw-chart-svg).
  const follow = (event) => {
    const at = event.clientX - chart.getBoundingClientRect().left;
    select(xs.reduce((best, here, i) => (Math.abs(here - at) < Math.abs(xs[best] - at) ? i : best), 0));
  };
  chart.addEventListener('pointerdown', follow);
  chart.addEventListener('pointermove', follow);
  //    The ← → keys: one day back or forward, starting from the newest.
  chart.addEventListener('keydown', (/** @type {any} */ event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    select(current < 0 ? rates.length - 1 : Math.min(rates.length - 1, Math.max(0, current + move)));
  });

  box.replaceChildren(chart, tooltip);

  // 7. The animation: only what's inside a rectangle ("clipPath") is visible,
  //    and the rectangle grows from the left. At the end it's taken away.
  const cover = svg('rect', { x: 0, y: 0, width: 0, height: HEIGHT });
  const clip = svg('clipPath', { id: 'ce-reveal' });
  clip.append(cover);
  chart.append(clip);
  lines.setAttribute('clip-path', 'url(#ce-reveal)');
  play(chart, startedAt, LINE_TIME, (p) => {
    cover.setAttribute('width', String(AXIS_W + (plotW + RIGHT) * p));
    if (p < 1) return;
    lines.removeAttribute('clip-path');
    clip.remove();
  });
}
