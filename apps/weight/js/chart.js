/*
 * =============================================================================
 * apps/weight/js/chart.js — the chart of the weight
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Draws the weight over time (docs/weight.md §3.3): one point per saved day, the
 *   trend (a smooth curve through the points, see trend() in js/values.js),
 *   kilograms on the left, dates at the bottom, and a dashed line at the goal.
 *   Touching the chart (or sliding a finger, moving the mouse, the ← → keys) shows
 *   a thin line and a small box with that day's weight.
 *   The left axis does NOT start from 0 (see axisValues() in js/values.js).
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   It has the look of Patrimonio's chart: the small drawing functions come from
 *   apps/networth/js/chart.js (the words "SVG" and "namespace" are explained
 *   there), the styles from apps/networth/networth.css and weight.css.
 *   apps/weight/js/app.js calls drawWeightChart().
 * =============================================================================
 */

import { addDays, daysBetween } from '../../../core/js/dates.js';
import { t } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';
import { svg, play, axisDates, dateLabel, FULL_DATE } from '../../networth/js/chart.js';
import { axisValues, formatKg, trend } from './values.js';

// Sizes in pixels, the same as Patrimonio's chart.
const HEIGHT = 200;        // the whole chart (at least: see "extra" below)
const AXIS_W = 36;         // room on the left for "72,5"
const RIGHT = 14;          // room on the right for half of the last date
const LABELS_H = 20;       // room at the bottom for the dates
const TOP = 8;             // a little air above the highest value
const LINE_TIME = 1000;    // the animation, in milliseconds (1000 = 1 second)
const DOT = 3;             // a point's radius
const DOT_SMALL = 2;       // … when the points are close together
const DOT_ROOM = 9;        // "close together" = less than this much room per point
const TREND_STEP = 3;      // the trend is drawn in little pieces this wide

// An axis value: "72", or "72,5" when the values are half a kilo apart.
const AXIS = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });

/*
 * drawWeightChart(box, entries, goal, extra, startedAt) — draws the chart inside "box",
 * replacing what was there.
 * Inputs: box       — the element to draw in (its width decides the chart's width);
 *         entries   — the days to show, oldest first, at least one: [{ day, kg }, …];
 *         goal      — the goal in kg, or null for no dashed line;
 *         extra     — how many pixels taller than HEIGHT (app.js, drawCards);
 *         startedAt — when the animation started (performance.now()); left out =
 *                     no animation.
 * Called by app.js when the page opens, when the data, the range or the person
 * change and when the window changes size.
 */
export function drawWeightChart(box, entries, goal, extra = 0, startedAt = -Infinity) {
  const width = box.clientWidth;
  const right = width - RIGHT;
  const plotW = right - AXIS_W;
  const height = HEIGHT + extra;
  const bottom = height - LABELS_H;

  // 1. Where a weight and a day go: y(kg) and x(day), in pixels. A single day goes
  //    in the middle.
  const axis = axisValues([...entries.map((entry) => entry.kg), ...(goal === null ? [] : [goal])]);
  const [lo, hi] = [axis[0], axis.at(-1)];
  const y = (kg) => TOP + (bottom - TOP) * (1 - (kg - lo) / (hi - lo));
  const first = entries[0].day;
  const last = entries.at(-1).day;
  const perDay = plotW / Math.max(1, daysBetween(first, last));
  const x = (day) => (last > first ? AXIS_W + daysBetween(first, day) * perDay : AXIS_W + plotW / 2);
  const xs = entries.map((entry) => x(entry.day));

  // The chart can be reached with the keyboard (tabindex 0); its name for
  // screen readers says what it is and the newest weight.
  const chart = svg('svg', {
    width, height, class: 'nw-chart-svg wt-chart-svg', tabindex: 0, role: 'img',
    'aria-label': `${t('wt.chart')}. ${dateLabel(last, FULL_DATE)}: ${formatKg(entries.at(-1).kg)} kg`,
  });

  // 2. The faint horizontal lines and their values on the left.
  for (const value of axis) {
    chart.append(svg('line', { x1: AXIS_W, x2: right, y1: y(value), y2: y(value), class: 'nw-grid' }));
    const label = svg('text', { x: AXIS_W - 6, y: y(value) + 4, class: 'nw-axis', 'text-anchor': 'end' });
    label.textContent = AXIS.format(value);
    chart.append(label);
  }

  // 3. The dates, as many as fit.
  for (const { day, text } of axisDates(first, last, perDay)) {
    const label = svg('text', { x: x(day), y: height - 4, class: 'nw-axis', 'text-anchor': 'middle' });
    label.textContent = text;
    chart.append(label);
  }

  // 4. The points and, over them, the trend. They are in one group ("g"), so the
  //    animation (8.) uncovers them together.
  const drawing = svg('g');
  const radius = plotW / entries.length >= DOT_ROOM ? DOT : DOT_SMALL;
  for (const [i, entry] of entries.entries()) {
    drawing.append(svg('circle', { cx: xs[i], cy: y(entry.kg), r: radius, class: 'wt-dot' }));
  }
  //    The trend: its weight every few days (about every TREND_STEP pixels), joined
  //    by a line. Where days are missing the curve may go past the chart's edges:
  //    a "clipPath" hides what's outside.
  const at = trend(entries);
  if (at) {
    const every = Math.max(1, Math.round(TREND_STEP / perDay));
    const days = [];
    for (let day = first; day < last; day = addDays(day, every)) days.push(day);
    days.push(last);
    const frame = svg('clipPath', { id: 'wt-frame' });
    frame.append(svg('rect', { x: AXIS_W, y: TOP, width: plotW, height: bottom - TOP }));
    drawing.append(frame, svg('path', {
      d: `M${days.map((day) => `${x(day).toFixed(1)},${y(at(day)).toFixed(1)}`).join('L')}`,
      class: 'wt-trend', 'clip-path': 'url(#wt-frame)',
    }));
  }
  chart.append(drawing);

  // 5. The goal: a dashed line with its name, at the right just above it (or under
  //    it, when it's at the very top).
  if (goal !== null) {
    const goalY = y(goal);
    const label = svg('text', {
      x: right, y: goalY - 5 < TOP + 8 ? goalY + 13 : goalY - 5, class: 'nw-axis wt-goal-label', 'text-anchor': 'end',
    });
    label.textContent = `${t('wt.goal')} ${formatKg(goal)}`;
    chart.append(svg('line', { x1: AXIS_W, x2: right, y1: goalY, y2: goalY, class: 'wt-goal' }), label);
  }

  // 6. The chosen day: a thin vertical line, a bigger dot and the box with the
  //    weight. All hidden at first.
  const cursor = svg('line', { y1: TOP, y2: bottom, class: 'nw-cursor', visibility: 'hidden' });
  const mark = svg('circle', { r: 5, class: 'wt-dot', visibility: 'hidden' });
  chart.append(cursor, mark);
  const tooltip = el('div', { className: 'nw-tooltip', role: 'status' });
  tooltip.hidden = true;
  let current = -1; // the day shown now (-1 = none)

  // select(i) — shows day i. The box sits on the side with more room.
  const select = (i) => {
    if (i === current) return;
    current = i;
    cursor.setAttribute('x1', String(xs[i]));
    cursor.setAttribute('x2', String(xs[i]));
    mark.setAttribute('cx', String(xs[i]));
    mark.setAttribute('cy', String(y(entries[i].kg)));
    for (const part of [cursor, mark]) part.setAttribute('visibility', 'visible');
    tooltip.replaceChildren(el('div', { className: 'nw-tooltip-head' }, [
      el('span', { textContent: dateLabel(entries[i].day, FULL_DATE) }),
      el('span', { textContent: `${formatKg(entries[i].kg)} kg` }),
    ]));
    tooltip.hidden = false;
    const wanted = xs[i] < width / 2 ? xs[i] + 8 : xs[i] - 8 - tooltip.offsetWidth;
    tooltip.style.left = `${Math.min(Math.max(0, wanted), width - tooltip.offsetWidth)}px`;
    tooltip.style.top = `${(TOP + bottom - tooltip.offsetHeight) / 2}px`;
  };

  // 7. A finger or the mouse: the day closest to it. Sliding up and down still
  //    scrolls the page (networth.css, .nw-chart-svg).
  const follow = (event) => {
    const here = event.clientX - chart.getBoundingClientRect().left;
    select(xs.reduce((best, px, i) => (Math.abs(px - here) < Math.abs(xs[best] - here) ? i : best), 0));
  };
  chart.addEventListener('pointerdown', follow);
  chart.addEventListener('pointermove', follow);
  //    The ← → keys: one saved day back or forward, starting from the newest.
  chart.addEventListener('keydown', (/** @type {any} */ event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    select(current < 0 ? entries.length - 1 : Math.min(entries.length - 1, Math.max(0, current + move)));
  });

  box.replaceChildren(chart, tooltip);

  // 8. The animation: only what's inside a rectangle ("clipPath") is visible,
  //    and the rectangle grows from the left. At the end it's taken away.
  const cover = svg('rect', { x: 0, y: 0, width: 0, height });
  const clip = svg('clipPath', { id: 'wt-reveal' });
  clip.append(cover);
  chart.append(clip);
  drawing.setAttribute('clip-path', 'url(#wt-reveal)');
  play(chart, startedAt, LINE_TIME, (p) => {
    cover.setAttribute('width', String(AXIS_W + (plotW + RIGHT) * p));
    if (p < 1) return;
    drawing.removeAttribute('clip-path');
    clip.remove();
  });
}
