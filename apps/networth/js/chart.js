/*
 * =============================================================================
 * apps/networth/js/chart.js — the stacked area chart of the Total card
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Draws the net worth over time (docs/networth.md §3.2) with plain SVG
 *   (the browser's built-in drawing language), no chart library:
 *     - one coloured area per category, stacked on top of each other, so the
 *       top edge is the net worth and each colour shows its category's part;
 *     - values on the left ("50k", "100k"…) with faint lines across,
 *       starting from 0 (needed, or the areas' heights would be misleading);
 *     - some months along the bottom ("gen 26"), as many as fit;
 *     - a legend under it (coloured dot + category name);
 *     - tap a month (or move the mouse, or the keyboard's Tab) → a thin line
 *       and a small box with the month, its total and each category's value.
 *   DEBTS: a category that is below zero in a month (e.g. a mortgage bigger
 *   than the rest) is drawn BELOW the 0 line. The coloured top is then higher
 *   than the net worth, so a dark line shows the net worth itself.
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls drawAreaChart().
 *
 * WORDS USED BELOW
 *   - "SVG": a picture described with shapes (<path> = any outline,
 *     <line>, <text>). Coordinates are in pixels from the top-left corner,
 *     so y grows DOWNWARDS: a higher value = a smaller y.
 *   - "namespace": SVG elements must be created with createElementNS and
 *     the SVG address below, or the browser treats them as unknown HTML.
 *   - "series": one coloured area (a category).
 * =============================================================================
 */

import { formatDate, t } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';

const SVG = 'http://www.w3.org/2000/svg';

// Sizes in pixels (the chart is as wide as its card; these don't change).
const HEIGHT = 240;        // the whole chart, without the legend
const AXIS_W = 36;         // room on the left for "120k"
const RIGHT = 14;          // room on the right for half of the last month's name
const LABELS_H = 20;       // room at the bottom for the month names
const TOP = 8;             // a little air above the highest value
const MIN_LABEL_GAP = 48;  // at least this much room per month name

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
 * monthLabel(month) — "2026-09-01" → "set 26".
 */
function monthLabel(month) {
  return `${monthName(month)} ${month.slice(2, 4)}`;
}

/*
 * monthNumber(month) — "2026-09-01" → a counter that grows by 1 each month,
 * so a month that was never saved leaves its true distance on the chart.
 */
function monthNumber(month) {
  const [year, m] = month.split('-').map(Number);
  return year * 12 + m - 1;
}

/*
 * stack(rows, series) — where each area starts and ends, in euro.
 * Values above 0 pile up from 0 upwards, values below 0 from 0 downwards.
 * Returns, for each series, one [from, to] pair per month.
 */
export function stack(rows, series) {
  const up = rows.map(() => 0);
  const down = rows.map(() => 0);
  return series.map((id) => rows.map((row, i) => {
    const value = row.parts[id] ?? 0;
    const pile = value < 0 ? down : up;
    const from = pile[i];
    pile[i] += value;
    return [from, pile[i]];
  }));
}

/*
 * drawAreaChart(box, rows, series) — draws the chart and its legend inside
 * "box" (an empty <div>), replacing what was there.
 * Inputs: box    — the element to draw in (its width decides the chart's width);
 *         rows   — the months to show, oldest first:
 *                  [{ month: '2026-09-01', net_worth: 123, parts: { banche: 23, … } }, …];
 *         series — the areas, from the bottom one to the top one:
 *                  ['immobili', 'banche', …]. Names: t('nw.cat.<id>');
 *                  colours: --color-nw-<id> in core/css/base.css.
 * With every value at 0: the empty axes, and all the categories in the legend.
 * Called by app.js when the page opens, when the data or the range
 * (6M … Max) changes, and when the window changes size.
 */
export function drawAreaChart(box, rows, series) {
  box.replaceChildren();
  if (rows.length === 0) return;

  // Only the series that have a value in at least one of these months.
  const shown = series.filter((id) => rows.some((row) => row.parts[id]));
  const bands = stack(rows, shown);

  const width = box.clientWidth;
  const right = width - RIGHT;
  const plotW = right - AXIS_W;
  const bottom = HEIGHT - LABELS_H;

  // The axis: from 0 (or lower, with debts) to a round number above the top.
  const ends = [0, ...rows.map((r) => r.net_worth), ...bands.flat(2)];
  const min = Math.min(...ends);
  const max = Math.max(...ends);
  const step = niceStep(max - min || 2000);
  const lo = Math.floor(min / step) * step;
  const hi = max > min ? Math.max(Math.ceil(max / step) * step, lo + step) : lo + 4 * step;
  const y = (value) => TOP + (bottom - TOP) * (1 - (value - lo) / (hi - lo));

  // x(n) — the horizontal pixel of a month number. A single month goes in
  // the middle.
  const first = monthNumber(rows[0].month);
  const last = monthNumber(rows.at(-1).month);
  const perMonth = last > first ? plotW / (last - first) : plotW;
  const x = (n) => (last > first ? AXIS_W + (n - first) * perMonth : AXIS_W + plotW / 2);
  const xs = rows.map((row) => x(monthNumber(row.month)));

  const chart = svg('svg', { width, height: HEIGHT, class: 'nw-chart-svg' });

  // outline(values) — the points of a line through one value per month. A
  // single month has no width, so its line spans the whole chart instead.
  const outline = (values) => (rows.length === 1
    ? [`${AXIS_W},${y(values[0])}`, `${right},${y(values[0])}`]
    : values.map((value, i) => `${xs[i]},${y(value)}`));

  // 1. The areas: along the top edge, then back along the bottom edge. The
  //    thin white outline (networth.css) keeps neighbours apart.
  shown.forEach((id, s) => {
    const upper = outline(bands[s].map((band) => band[1]));
    const lower = outline(bands[s].map((band) => band[0])).reverse();
    chart.append(svg('path', {
      d: `M${[...upper, ...lower].join('L')}Z`, class: 'nw-area', style: `fill: var(--color-nw-${id})`,
    }));
  });

  // 2. The faint horizontal lines and their values on the left; 0 is darker.
  for (let value = lo; value <= hi + step / 2; value += step) {
    const isZero = Math.abs(value) < step / 2;
    chart.append(svg('line', {
      x1: AXIS_W, x2: right, y1: y(value), y2: y(value), class: isZero ? 'nw-grid is-zero' : 'nw-grid',
    }));
    const label = svg('text', { x: AXIS_W - 6, y: y(value) + 4, class: 'nw-axis', 'text-anchor': 'end' });
    label.textContent = shortValue(isZero ? 0 : value);
    chart.append(label);
  }

  // 3. With debts, the net worth line (see DEBTS at the top).
  const hasDebts = bands.some((band) => band.some(([, to]) => to < 0));
  if (hasDebts) {
    chart.append(svg('path', { d: `M${outline(rows.map((r) => r.net_worth)).join('L')}`, class: 'nw-net-line' }));
  }

  // 4. The month names, as many as fit, counting back from the newest month,
  //    so it always has its name.
  const every = Math.ceil(MIN_LABEL_GAP / perMonth);
  for (let n = last; n >= first; n -= every) {
    const month = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}-01`;
    const label = svg('text', { x: x(n), y: HEIGHT - 4, class: 'nw-axis', 'text-anchor': 'middle' });
    label.textContent = monthLabel(month);
    chart.append(label);
  }

  // 5. The tapped month: a thin vertical line, and the box with its values
  //    (networth.css, .nw-tooltip). Both hidden at first.
  const cursor = svg('line', { y1: TOP, y2: bottom, class: 'nw-cursor', visibility: 'hidden' });
  chart.append(cursor);
  const tooltip = el('div', { className: 'nw-tooltip' });
  tooltip.hidden = true;

  // select(i) — shows the line and the box of month i. The box sits on the
  // side of the line with more room, inside the chart.
  const select = (i) => {
    cursor.setAttribute('x1', String(xs[i]));
    cursor.setAttribute('x2', String(xs[i]));
    cursor.setAttribute('visibility', 'visible');
    tooltip.replaceChildren(
      el('div', { className: 'nw-tooltip-head' }, [
        el('span', { textContent: monthLabel(rows[i].month) }),
        el('span', { textContent: `€ ${EURO.format(rows[i].net_worth)}` }),
      ]),
      // The same order as on the chart: the top area first.
      ...[...shown].reverse().filter((id) => rows[i].parts[id]).map((id) => el('div', { className: 'nw-tooltip-line' }, [
        el('span', { className: `nw-cat-dot cat-${id}` }),
        el('span', { textContent: t(`nw.cat.${id}`) }),
        el('span', { textContent: `€ ${EURO.format(rows[i].parts[id])}` }),
      ])),
    );
    tooltip.hidden = false;
    const wanted = xs[i] < width / 2 ? xs[i] + 8 : xs[i] - 8 - tooltip.offsetWidth;
    tooltip.style.left = `${Math.min(Math.max(0, wanted), width - tooltip.offsetWidth)}px`;
    tooltip.style.top = `${TOP}px`;
  };

  // 6. One see-through strip per month, from halfway to the previous month to
  //    halfway to the next: easy to hit with a finger (none on an
  //    empty chart: there is nothing to read). It can get keyboard
  //    focus (tabindex 0) and has a name for screen readers (aria-label).
  if (shown.length > 0) rows.forEach((row, i) => {
    const from = i === 0 ? AXIS_W : (xs[i - 1] + xs[i]) / 2;
    const to = i === rows.length - 1 ? right : (xs[i] + xs[i + 1]) / 2;
    const parts = shown.filter((id) => row.parts[id])
      .map((id) => `${t(`nw.cat.${id}`)} € ${EURO.format(row.parts[id])}`);
    const strip = svg('rect', {
      x: from, width: to - from, y: TOP, height: bottom - TOP, class: 'nw-hit', tabindex: 0, role: 'img',
      'aria-label': [`${monthLabel(row.month)}: € ${EURO.format(row.net_worth)}`, ...parts].join(', '),
    });
    for (const event of ['click', 'focus', 'pointerenter']) strip.addEventListener(event, () => select(i));
    chart.append(strip);
  });

  // 7. The legend, in the order of the areas from the bottom up (on an empty
  //    chart: all the categories, without "other").
  const named = shown.length > 0 ? shown : series.filter((id) => id !== 'other');
  const legend = el('ul', { className: 'nw-chart-legend list-unstyled mb-0' }, [
    ...named.map((id) => el('li', {}, [
      el('span', { className: `nw-cat-dot cat-${id}`, 'aria-hidden': 'true' }),
      el('span', { textContent: t(`nw.cat.${id}`) }),
    ])),
    ...(hasDebts ? [el('li', {}, [
      el('span', { className: 'nw-legend-line', 'aria-hidden': 'true' }),
      el('span', { textContent: t('nw.total') }),
    ])] : []),
  ]);

  box.append(chart, tooltip, legend);
}
