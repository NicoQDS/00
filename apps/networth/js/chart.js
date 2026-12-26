/*
 * =============================================================================
 * apps/networth/js/chart.js — the bar chart of the Total card
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Draws the net worth bar chart (docs/networth.md §3.2) with plain SVG
 *   (the browser's built-in drawing language), no chart library:
 *     - one green bar per saved month;
 *     - the month under each bar ("gen", "feb"…; when there are many bars,
 *       only some of them, so the labels don't overlap);
 *     - 4–5 values on the right ("110k", "120k"…) with faint lines across;
 *     - tap (or focus with the keyboard) a bar → it turns dark and a small
 *       tooltip shows its month and value ("set 26 · € 123.456").
 *   The value axis does NOT start at 0: it starts a little under the lowest
 *   month, so small changes are visible (like the inspiration picture).
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls drawBarChart().
 *
 * WORDS USED BELOW
 *   - "SVG": a picture described with shapes (<rect> = rectangle,
 *     <line>, <text>). Coordinates are in pixels from the top-left corner,
 *     so y grows DOWNWARDS: a higher value = a smaller y.
 *   - "namespace": SVG elements must be created with createElementNS and
 *     the SVG address below, or the browser treats them as unknown HTML.
 * =============================================================================
 */

import { formatDate } from '../../../core/js/i18n.js';

const SVG = 'http://www.w3.org/2000/svg';

// Sizes in pixels (the chart is as wide as its card; these don't change).
const HEIGHT = 180;        // the whole chart
const AXIS_W = 40;         // room on the right for "120k"
const LABELS_H = 18;       // room at the bottom for the month names
const TOP = 8;             // a little air above the highest bar
const MIN_LABEL_GAP = 28;  // at least this much room per month name

// Number formats, the Italian way: "123.457" and "12,5".
const EURO = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
const ONE_DECIMAL = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });

/*
 * svg(tag, attributes) — creates one SVG element with its attributes,
 * e.g. svg('rect', { x: 0, y: 0, width: 10, height: 20 }).
 */
function svg(tag, attributes = {}) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

/*
 * niceStep(range) — a "round" distance between the axis values, so the
 * axis reads 110k, 120k, 130k and not 112.347, 124.913…
 * Aims at about 4 steps; the step is 1, 2 or 5 × a power of ten
 * (…, 1000, 2000, 5000, 10000, 20000, …).
 */
export function niceStep(range) {
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough)); // e.g. 10000 for 23000
  for (const n of [1, 2, 5]) {
    if (n * power >= rough) return n * power;
  }
  return 10 * power;
}

/*
 * axisRange(values) — the lowest and highest value of the axis, and its step:
 * a round number a little under the lowest month, and a round number at or
 * above the highest. If every month has the same value, the axis still
 * gets some height (10% of the value, or 1000).
 * Returns { lo, hi, step }.
 */
export function axisRange(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || Math.abs(max) * 0.1 || 1000;
  const step = niceStep(range);
  // One step under the lowest month, so the shortest bar is still visible.
  const lo = Math.floor(min / step) * step - step;
  const hi = Math.ceil(max / step) * step;
  return { lo, hi: hi > lo ? hi : lo + step, step };
}

/*
 * shortValue(value) — an axis value: "120k" for thousands, "1,2M" for
 * millions, the plain number below 1000.
 */
function shortValue(value) {
  if (Math.abs(value) >= 1e6) return `${ONE_DECIMAL.format(value / 1e6)}M`;
  if (Math.abs(value) >= 1000) return `${ONE_DECIMAL.format(value / 1000)}k`;
  return EURO.format(value);
}

/*
 * monthName(month) — "2026-09-01" → "set" (the short month name in the
 * page's language, without a final dot).
 */
function monthName(month) {
  return formatDate(month, { month: 'short' }).replace('.', '');
}

/*
 * drawBarChart(box, rows) — draws the chart inside "box" (an empty <div>),
 * replacing what was there.
 * Inputs: box  — the element to draw in (its width decides the chart's width);
 *         rows — the months to show, oldest first:
 *                [{ month: '2026-09-01', net_worth: 123456.78 }, …].
 * With no rows, the box is left empty (app.js shows a message instead).
 * Called by app.js when the page opens, when the range (1 anno / Tutto)
 * changes, and when the window changes size.
 */
export function drawBarChart(box, rows) {
  box.replaceChildren();
  if (rows.length === 0) return;

  const width = box.clientWidth;
  const plotW = width - AXIS_W;                  // where the bars go
  const plotH = HEIGHT - LABELS_H - TOP;
  const { lo, hi, step } = axisRange(rows.map((r) => r.net_worth));

  // y(value) — the vertical pixel of a value (hi at the top, lo at the bottom).
  const y = (value) => TOP + plotH * (1 - (value - lo) / (hi - lo));

  // Each month gets an equal slot; the bar fills 60% of it (the rest is air).
  const slot = plotW / rows.length;
  const barW = Math.max(2, slot * 0.6);

  const chart = svg('svg', { width, height: HEIGHT, class: 'nw-chart-svg' });

  // 1. The faint horizontal lines and their values on the right.
  for (let value = lo; value <= hi + step / 2; value += step) {
    chart.append(svg('line', { x1: 0, x2: plotW, y1: y(value), y2: y(value), class: 'nw-grid' }));
    const label = svg('text', { x: width - 2, y: y(value) + 4, class: 'nw-axis', 'text-anchor': 'end' });
    label.textContent = shortValue(value);
    chart.append(label);
  }

  // 2. The month names: every month if there's room, else every 2nd, 3rd…
  //    always counting back from the newest month, so it always has its name.
  const every = Math.ceil(MIN_LABEL_GAP / slot);

  // 3. The bars. Each one is a <rect> that can get keyboard focus
  //    (tabindex 0) and has a name for screen readers (aria-label).
  const bars = rows.map((row, i) => {
    const x = i * slot + (slot - barW) / 2;
    const bar = svg('rect', {
      x, width: barW, y: y(row.net_worth), height: Math.max(1, y(lo) - y(row.net_worth)),
      rx: Math.min(3, barW / 2), class: 'nw-bar', tabindex: 0, role: 'img',
      'aria-label': tooltipText(row),
    });
    chart.append(bar);

    if ((rows.length - 1 - i) % every === 0) {
      const label = svg('text', { x: i * slot + slot / 2, y: HEIGHT - 4, class: 'nw-axis', 'text-anchor': 'middle' });
      label.textContent = monthName(row.month);
      chart.append(label);
    }
    return bar;
  });

  // 4. The tooltip: a small HTML box placed over the chart, above the bar
  //    that was tapped (networth.css, .nw-tooltip). Hidden at first.
  const tooltip = document.createElement('div');
  tooltip.className = 'nw-tooltip';
  tooltip.hidden = true;

  // select(i) — highlights bar i and shows its tooltip, centred over it but
  // never sticking out of the chart's sides.
  const select = (i) => {
    bars.forEach((bar, j) => bar.classList.toggle('is-selected', j === i));
    tooltip.textContent = tooltipText(rows[i]);
    tooltip.hidden = false;
    const centre = i * slot + slot / 2;
    const left = Math.min(Math.max(0, centre - tooltip.offsetWidth / 2), width - tooltip.offsetWidth);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(0, y(rows[i].net_worth) - tooltip.offsetHeight - 6)}px`;
  };

  // A tap anywhere in a month's slot (not only on the thin bar) selects it:
  // easier with a finger. Keyboard focus on a bar selects it too.
  chart.addEventListener('click', (e) => {
    const x = e.clientX - chart.getBoundingClientRect().left;
    const i = Math.floor(x / slot);
    if (i >= 0 && i < rows.length) select(i);
  });
  bars.forEach((bar, i) => bar.addEventListener('focus', () => select(i)));

  box.append(chart, tooltip);
}

/*
 * tooltipText(row) — "set 26 · € 123.456": the month (short name and
 * 2-digit year) and the value.
 */
function tooltipText(row) {
  return `${monthName(row.month)} ${row.month.slice(2, 4)} · € ${EURO.format(row.net_worth)}`;
}
