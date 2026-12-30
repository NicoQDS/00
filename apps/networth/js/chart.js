/*
 * =============================================================================
 * apps/networth/js/chart.js — the charts: areas (Total card) and donut (Categories card)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Draws the net worth over time (docs/networth.md §3.2) with plain SVG
 *   (the browser's built-in drawing language), no chart library:
 *     - one coloured area per category, stacked on top of each other, so the
 *       top edge is the net worth and each colour shows its category's part;
 *     - values on the left ("50k", "100k"…) with faint lines across,
 *       starting from 0 (needed, or the areas' heights would be misleading);
 *     - some dates along the bottom ("gen 26", or "29 dic" when the days
 *       shown are few), as many as fit;
 *     - a legend under it (coloured dot + category name);
 *     - tap a saved day (or slide a finger along the chart, move the mouse, or the keyboard's Tab) → a thin line
 *       and a small box with the date, its total and each category's value.
 *   DEBTS: a category that is below zero on a day (e.g. a mortgage bigger
 *   than the rest) is drawn BELOW the 0 line. The coloured top is then higher
 *   than the net worth, so a dark line shows the net worth itself.
 *
 *   It also draws the donut of the Categories card (§3.3): drawDonut(), at the end.
 *
 *   ANIMATIONS: the areas appear from left to right, the donut opens like a fan
 *   (play(), below). To change how long they take, edit AREA_TIME and FAN_TIME.
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls drawAreaChart() and drawDonut().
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

import { addDays, daysBetween, makeDate, parts } from '../../../core/js/dates.js';
import { formatDate, t } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';

const SVG = 'http://www.w3.org/2000/svg';

// Sizes in pixels (the chart is as wide as its card; these don't change).
const HEIGHT = 240;        // the whole chart, without the legend (at least: see "extra" below)
const AXIS_W = 36;         // room on the left for "120k"
const RIGHT = 14;          // room on the right for half of the last date
const LABELS_H = 20;       // room at the bottom for the dates
const TOP = 8;             // a little air above the highest value
const MIN_LABEL_GAP = 48;  // at least this much room per date
const FEW_DAYS = 120;      // up to this many days: dates with the day ("29 dic"), not just the month

// How long the animations take, in milliseconds (1000 = 1 second).
const AREA_TIME = 1000;    // the areas, from left to right
const FAN_TIME = 900;      // the donut, opening like a fan
const LABELS_FROM = 0.7;   // the donut's labels appear in the last part of its time (0.7 = the last 30%)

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
 * play(chart, startedAt, time, frame) — runs an animation: calls frame(p) again and
 * again, with p going from 0 (start) to 1 (finished), fast at first and slower at the end.
 * Inputs: chart     — the drawing; if it's replaced by a new one, the animation stops;
 *         startedAt — when it started (performance.now()). A drawing made again halfway
 *                     (e.g. when the page's font arrives) so goes on from the same
 *                     point. -Infinity = long ago: the finished drawing, no animation;
 *         time      — how long it takes, in milliseconds;
 *         frame     — draws the animation at point p.
 * Someone who asked their phone for less movement ("reduced motion") sees the
 * finished drawing at once.
 */
function play(chart, startedAt, time, frame) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) startedAt = -Infinity;
  const next = () => {
    const passed = Math.min(1, Math.max(0, (performance.now() - startedAt) / time));
    frame(1 - (1 - passed) ** 3);
    if (passed < 1) requestAnimationFrame(() => { if (chart.isConnected) next(); });
  };
  next();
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
 * dateLabel(day, options) — "2026-09-01" → "set 26", "1 set" or "1 set 26",
 * depending on the parts asked for (as in formatDate, core/js/i18n.js).
 */
function dateLabel(day, options) {
  return formatDate(day, options).replace('.', '');
}
const MONTH_YEAR = { month: 'short', year: '2-digit' };
const DAY_MONTH = { day: 'numeric', month: 'short' };
const FULL_DATE = { day: 'numeric', month: 'short', year: '2-digit' };

/*
 * axisDates(first, last, perDay) — the dates to write under the chart, newest first:
 *   - few days shown: every so many days, counting back from the newest;
 *   - more: the 1st of a month, every so many months, counting back.
 * "So many" = as few as possible with MIN_LABEL_GAP pixels between two dates.
 * perDay = pixels per day. Returns [{ day, text }, …].
 */
export function axisDates(first, last, perDay) {
  const dates = [];
  if (daysBetween(first, last) <= FEW_DAYS) {
    const every = Math.ceil(MIN_LABEL_GAP / perDay);
    for (let day = last; day >= first; day = addDays(day, -every)) {
      dates.push({ day, text: dateLabel(day, DAY_MONTH) });
    }
    return dates;
  }
  const every = Math.ceil(MIN_LABEL_GAP / (perDay * 28)); // 28 = the shortest month
  const { year, month } = parts(last);
  for (let n = year * 12 + month - 1; ; n -= every) { // months counted from year 0
    const day = makeDate(Math.floor(n / 12), (n % 12) + 1, 1);
    if (day < first) return dates;
    dates.push({ day, text: dateLabel(day, MONTH_YEAR) });
  }
}

/*
 * stack(rows, series) — where each area starts and ends, in euro.
 * Values above 0 pile up from 0 upwards, values below 0 from 0 downwards.
 * Returns, for each series, one [from, to] pair per day.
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
 * drawAreaChart(box, rows, series, extra, startedAt) — draws the chart and its legend inside
 * "box" (an empty <div>), replacing what was there.
 * Inputs: box    — the element to draw in (its width decides the chart's width);
 *         rows   — the saved days to show, oldest first:
 *                  [{ day: '2026-09-01', net_worth: 123, parts: { banche: 23, … } }, …];
 *         series — the areas, from the bottom one to the top one:
 *                  ['immobili', 'banche', …]. Names: t('nw.cat.<id>');
 *                  colours: --color-nw-<id> in core/css/base.css;
 *         extra  — how many pixels taller than HEIGHT (app.js, drawCards);
 *         startedAt — when the animation started (see play()); left out = no animation.
 * With every value at 0: the empty axes, and all the categories in the legend.
 * Called by app.js when the page opens, when the data or the range
 * (6M … Max) changes, and when the window changes size.
 */
export function drawAreaChart(box, rows, series, extra = 0, startedAt = -Infinity) {
  box.replaceChildren();
  if (rows.length === 0) return;

  // Only the series that have a value on at least one of these days.
  const shown = series.filter((id) => rows.some((row) => row.parts[id]));
  const bands = stack(rows, shown);

  const width = box.clientWidth;
  const right = width - RIGHT;
  const plotW = right - AXIS_W;
  const height = HEIGHT + extra;
  const bottom = height - LABELS_H;

  // The axis: from 0 (or lower, with debts) to a round number above the top.
  const ends = [0, ...rows.map((r) => r.net_worth), ...bands.flat(2)];
  const min = Math.min(...ends);
  const max = Math.max(...ends);
  const step = niceStep(max - min || 2000);
  const lo = Math.floor(min / step) * step;
  const hi = max > min ? Math.max(Math.ceil(max / step) * step, lo + step) : lo + 4 * step;
  const y = (value) => TOP + (bottom - TOP) * (1 - (value - lo) / (hi - lo));

  // x(day) — the horizontal pixel of a day: days far apart are far apart on
  // the chart too. A single day goes in the middle.
  const first = rows[0].day;
  const last = rows.at(-1).day;
  const perDay = plotW / Math.max(1, daysBetween(first, last));
  const x = (day) => (last > first ? AXIS_W + daysBetween(first, day) * perDay : AXIS_W + plotW / 2);
  const xs = rows.map((row) => x(row.day));

  const chart = svg('svg', { width, height, class: 'nw-chart-svg' });

  // outline(values) — the points of a line through one value per day. A
  // single day has no width, so its line spans the whole chart instead.
  const outline = (values) => (rows.length === 1
    ? [`${AXIS_W},${y(values[0])}`, `${right},${y(values[0])}`]
    : values.map((value, i) => `${xs[i]},${y(value)}`));

  // 1. The areas: along the top edge, then back along the bottom edge. The
  //    thin white outline (networth.css) keeps neighbours apart.
  //    They're in a group ("g"), which step 8 uncovers from left to right.
  const drawing = svg('g');
  chart.append(drawing);
  shown.forEach((id, s) => {
    const upper = outline(bands[s].map((band) => band[1]));
    const lower = outline(bands[s].map((band) => band[0])).reverse();
    drawing.append(svg('path', {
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
  const netLine = svg('g'); // uncovered together with the areas
  chart.append(netLine);
  if (hasDebts) {
    netLine.append(svg('path', { d: `M${outline(rows.map((r) => r.net_worth)).join('L')}`, class: 'nw-net-line' }));
  }

  // 4. The dates, as many as fit.
  for (const { day, text } of axisDates(first, last, perDay)) {
    const label = svg('text', { x: x(day), y: height - 4, class: 'nw-axis', 'text-anchor': 'middle' });
    label.textContent = text;
    chart.append(label);
  }

  // 5. The tapped day: a thin vertical line, and the box with its values
  //    (networth.css, .nw-tooltip). Both hidden at first.
  const cursor = svg('line', { y1: TOP, y2: bottom, class: 'nw-cursor', visibility: 'hidden' });
  chart.append(cursor);
  const tooltip = el('div', { className: 'nw-tooltip' });
  tooltip.hidden = true;
  let current = -1; // the day shown now (-1 = none)

  // select(i) — shows the line and the box of day i. The box sits on the
  // side of the line with more room, halfway up the chart.
  const select = (i) => {
    current = i;
    cursor.setAttribute('x1', String(xs[i]));
    cursor.setAttribute('x2', String(xs[i]));
    cursor.setAttribute('visibility', 'visible');
    tooltip.replaceChildren(
      el('div', { className: 'nw-tooltip-head' }, [
        el('span', { textContent: dateLabel(rows[i].day, FULL_DATE) }),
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
    tooltip.style.top = `${(TOP + bottom - tooltip.offsetHeight) / 2}px`;
  };

  // 6. One see-through strip per day, from halfway to the previous day to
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
      'aria-label': [`${dateLabel(row.day, FULL_DATE)}: € ${EURO.format(row.net_worth)}`, ...parts].join(', '),
    });
    for (const event of ['click', 'focus']) strip.addEventListener(event, () => select(i));
    chart.append(strip);
  });

  //    Sliding a finger (or moving the mouse): the line and the box follow it, on the
  //    closest saved day. While a finger slides, the phone sends every movement to the
  //    strip where it started: so it's the whole chart that listens, and the day
  //    comes from the finger's position. Up and down still scrolls the page
  //    (networth.css, .nw-chart-svg).
  const follow = (event) => {
    const at = event.clientX - chart.getBoundingClientRect().left;
    const distance = (i) => Math.abs(xs[i] - at);
    const closest = xs.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0);
    if (closest === current) return;
    select(closest);
  };
  if (shown.length > 0) {
    chart.addEventListener('pointerdown', follow);
    chart.addEventListener('pointermove', follow);
  }

  // 7. The legend, in the order of the areas from the bottom up (on an empty
  //    chart: all the categories).
  const named = shown.length > 0 ? shown : series;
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

  // 8. The animation: only what's inside a rectangle ("clipPath") is visible, and the
  //    rectangle grows from the left. At the end it's taken away.
  const cover = svg('rect', { x: 0, y: 0, width: 0, height });
  const clip = svg('clipPath', { id: 'nw-reveal' });
  clip.append(cover);
  chart.append(clip);
  for (const group of [drawing, netLine]) group.setAttribute('clip-path', 'url(#nw-reveal)');
  play(chart, startedAt, AREA_TIME, (p) => {
    cover.setAttribute('width', String(AXIS_W + plotW * p));
    if (p < 1) return;
    for (const group of [drawing, netLine]) group.removeAttribute('clip-path');
    clip.remove();
  });
}

// The donut's sizes, in pixels.
const DONUT_FACING_MAX = 90; // labels facing their slices: the biggest radius
const DONUT_FACING_MIN = 60; // … and the smallest (below it: labels at the sides)
const DONUT_NEAR = 8;      // … room between the ring and a label (smaller = closer; also in the corners)
const DONUT_FACING_LINE = 14; // … the shortest line
const DONUT_CORNER_MAX = 90; // labels in the 4 corners: the biggest radius
const DONUT_RISE = 10;     // labels in the 4 corners: the farthest, from the ring's top to the lines' ends
const DONUT_INSET = 14;    // labels in the 4 corners: room between the widest label and the edge
const DONUT_MAX = 140;     // labels at the sides: the widest diameter
const DONUT_SMALL = 100;   // narrower than this: labels on 3 lines, to give it room
const DONUT_LINE = 22;     // from the ring to a label, sideways
const DONUT_ELBOW = 7;     // how far a line first goes straight out of its slice
const DONUT_GAP = 3;       // the space between two slices
const LABEL_LINE = 17;     // height of one line of text
const LABEL_GAP = 8;       // at least this much room between two labels

/*
 * facingLayout(sizes, half, widths, labelH, bigger) — the usual layout: every label is straight
 * in front of the middle of its slice, joined to it by a short line that points
 * from the donut's centre to the label's.
 * It tries every turn of the donut, and some smaller donuts, and keeps those where the
 * labels fit in the card without touching. The best one is big, has short
 * lines, and has the first slice (the biggest) towards the top right, so the drawing
 * doesn't spin around when the values change.
 * Inputs: sizes  — each slice's share, 0–100, clockwise;
 *         half   — half of the drawing's width;
 *         widths — each label's width;
 *         labelH — the labels' height;
 *         bigger — when there's height to fill: { radius, height } = the biggest radius to
 *                  try and the height the drawing must stay in.
 * Returns { radius, places }, places as in donutLayout() below (side 0, and "label":
 * the label's middle, [x, y]), or null when there's no room, e.g. with several
 * tiny slices next to each other. Then cornerLayout() is used.
 */
export function facingLayout(sizes, half, widths, labelH, bigger = null) {
  if (sizes.length < 2) return null;
  const biggest = bigger?.radius ?? Math.min(DONUT_FACING_MAX, half * 0.46);
  let best = null;
  for (let radius = biggest; radius >= DONUT_FACING_MIN; radius -= 3) {
    for (let turn = 0; turn < 360; turn += 1) {
      const places = facingPlaces(sizes, radius, turn, half, widths, labelH);
      if (!places || (bigger && heightOf(radius, places, labelH) > bigger.height)) continue;
      const longest = Math.max(...places.map(({ end }) => Math.hypot(...end) - radius));
      // How far the first slice's middle is from the top right (315 degrees), 0–180.
      const away = Math.abs(((turn + sizes[0] * 1.8 - 315 + 540) % 360) - 180);
      const cost = (biggest - radius) + longest + 0.3 * away;
      if (!best || cost < best.cost) best = { cost, radius, places };
    }
  }
  return best && { radius: best.radius, places: best.places };
}

/*
 * heightOf(radius, places, labelH) — how tall the donut and its facing labels are.
 */
function heightOf(radius, places, labelH) {
  const middles = places.map((place) => place.label[1]);
  return Math.max(radius, Math.max(...middles) + labelH / 2) - Math.min(-radius, Math.min(...middles) - labelH / 2);
}

/*
 * facingPlaces(…) — used by facingLayout(): the places for one turn of the donut (in
 * degrees), or null when a label would leave the card or touch another one.
 */
function facingPlaces(sizes, radius, turn, half, widths, labelH) {
  let start = turn / 3.6;
  const places = [];
  for (const [i, size] of sizes.entries()) {
    const angle = ((start + size / 2) / 100) * 2 * Math.PI; // the slice's middle
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [w, h] = [widths[i] / 2 + 3, labelH / 2 + 2]; // half a label, with a little air
    // From the label's middle to its border, along the line.
    const inside = Math.min(w / Math.abs(cos), h / Math.abs(sin));
    // The label moves out until its closest point is clear of the ring.
    let far = radius + DONUT_FACING_LINE;
    const clear = () => Math.hypot(
      Math.max(0, Math.abs(cos * (far + inside)) - w), Math.max(0, Math.abs(sin * (far + inside)) - h),
    ) >= radius + DONUT_NEAR;
    while (!clear()) far += 1;
    const label = [cos * (far + inside), sin * (far + inside)];
    if (Math.abs(label[0]) + w > half + 3) return null;
    const touches = places.some((other, k) => Math.abs(other.label[0] - label[0]) < (widths[k] + widths[i]) / 2 + LABEL_GAP
      && Math.abs(other.label[1] - label[1]) < labelH + LABEL_GAP);
    if (touches) return null;
    const edge = [cos * radius, sin * radius];
    places.push({ start, side: 0, edge, elbow: edge, end: [cos * far, sin * far], label }); // no bend: elbow = edge
    start += size;
  }
  return places;
}

/*
 * cornerLayout(sizes, half, labelW) — the second choice, e.g. for two
 * tiny slices next to each other: 4 slices, with one label in
 * each corner of the card. A straight line joins each slice to the middle of its
 * label; the 4 lines end at mirrored points, so the drawing looks symmetric. The
 * labels are as close to the ring as they can be without a line crossing a label.
 * Inputs: sizes  — each slice's share, 0–100, clockwise;
 *         half   — half of the drawing's width;
 *         labelW — the widest label.
 * Returns { radius, places }, places as in donutLayout() below (as in facingLayout()), or null when
 * it can't be done well: not 4 slices, no room, or slices so small and close
 * to each other that a line would cross the ring. Then donutLayout() is used.
 */
export function cornerLayout(sizes, half, labelW) {
  if (sizes.length !== 4 || 2 * labelW + LABEL_GAP > 2 * half) return null;
  const radius = Math.min(DONUT_CORNER_MAX, half * 0.46);
  // The closest place for a label: its inner corner is on the ring's diagonal,
  // DONUT_NEAR away from the ring (Math.SQRT1_2 = the cosine of 45 degrees).
  const corner = (radius + DONUT_NEAR) * Math.SQRT1_2;
  // Where the lines end: the middle of a label, sideways, and just under (above)
  // it. Never so far out that a label leaves the card, nor so far in that two touch.
  const x = Math.max(Math.min(corner, half - DONUT_INSET - labelW) + labelW / 2, (labelW + LABEL_GAP) / 2);
  // How high: if the lines don't work in the closest place, a bit farther, and so on.
  const farthest = radius + DONUT_RISE;
  const closest = Math.sqrt((radius + DONUT_NEAR) ** 2 - (x - labelW / 2) ** 2);
  for (let y = Math.min(closest, farthest); y < farthest; y += 2) {
    const places = cornerPlaces(sizes, radius, x, y);
    if (places) return { radius, places };
  }
  const places = cornerPlaces(sizes, radius, x, farthest);
  return places && { radius, places };
}

/*
 * cornerPlaces(sizes, radius, x, y) — used by cornerLayout(): the 4 slices and their
 * lines, when the lines end x pixels to the side of the centre and y above / below it.
 * The donut is turned so that every slice faces its label as well as possible.
 * Returns the places, or null when a line would run along the ring or into a label.
 */
function cornerPlaces(sizes, radius, x, y) {
  const ends = [[x, -y], [x, y], [-x, y], [-x, -y]]; // clockwise from the top right

  // A line may leave its slice anywhere in the slice's middle 70%: it takes
  // the point closest to its label. Angles are in degrees, clockwise from the right.
  const norm = (angle) => angle - 360 * Math.round(angle / 360); // → -180 … 180
  let from = 0;
  const slices = sizes.map((size, i) => {
    const middle = (from + size / 2) * 3.6;
    from += size;
    return { middle, free: size * 3.6 * 0.35, target: (Math.atan2(ends[i][1], ends[i][0]) * 180) / Math.PI };
  });
  // Try every turn of the donut, one degree at a time: the best one has the
  // smallest "worst line"; between equals, lines closer to the slices' middles.
  let best = null;
  for (let turn = 0; turn < 360; turn += 1) {
    const offs = slices.map(({ middle, target }) => norm(target - middle - turn));
    const bends = offs.map((off, i) => Math.max(0, Math.abs(off) - slices[i].free));
    const cost = Math.max(...bends) + 0.05 * offs.reduce((sum, off) => sum + Math.abs(off), 0);
    if (!best || cost < best.cost) best = { cost, turn, offs };
  }

  let start = best.turn / 3.6;
  const places = slices.map(({ middle, free }, i) => {
    const off = Math.max(-free, Math.min(free, best.offs[i]));
    const angle = ((middle + best.turn + off) * Math.PI) / 180;
    const edge = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    const [endX, endY] = ends[i];
    const label = [endX, endY < 0 ? endY - LABEL_LINE - 3 : endY + LABEL_LINE + 1]; // 2 lines of text
    const place = { start, side: 0, edge, elbow: edge, end: ends[i], label }; // no bend: elbow = edge
    start += sizes[i];
    return place;
  });
  // Good only if every line goes clearly away from the ring, not along it, and
  // reaches its label from the side of the donut's middle (or it would cross the text).
  const good = places.every(({ edge, end }) => {
    if (y < radius + DONUT_RISE && edge[1] * Math.sign(end[1]) > y - 9) return false;
    const [dx, dy] = [end[0] - edge[0], end[1] - edge[1]];
    return (edge[0] * dx + edge[1] * dy) / (radius * Math.hypot(dx, dy)) > 0.3;
  });
  return good ? places : null;
}

/*
 * donutLayout(sizes, radius, gap) — the last choice, when the other two can't be
 * used: labels at the two sides.
 * The first slice (the biggest) is centred on the right, the others follow
 * clockwise: so the small ones are on the left, where their labels have room.
 * Inputs: sizes  — each slice's share, 0–100, biggest first;
 *         radius — the donut's outer radius;
 *         gap    — the smallest distance between two labels, centre to centre.
 * Returns one entry per slice, in pixels from the donut's centre:
 *   { start, side, edge, elbow, end }: where it starts (0–100, clockwise from the
 *   right), its label's side (1 = right, -1 = left, 0 = facing its slice),
 *   and the line's three points [x, y]; the label is next to the last one.
 */
export function donutLayout(sizes, radius, gap) {
  let start = -sizes[0] / 2;
  const places = sizes.map((size) => {
    const angle = ((start + size / 2) / 100) * 2 * Math.PI; // the slice's middle
    const point = (r) => [Math.cos(angle) * r, Math.sin(angle) * r];
    const place = {
      start, side: Math.cos(angle) >= 0 ? 1 : -1, edge: point(radius), elbow: point(radius + DONUT_ELBOW),
    };
    place.y = place.elbow[1];
    start += size;
    return place;
  });
  // On each side, from the top: labels too close are moved apart, then the
  // group is moved back so that it stays, on average, next to its slices.
  for (const side of [1, -1]) {
    const group = places.filter((place) => place.side === side).sort((a, b) => a.y - b.y);
    group.forEach((place, i) => {
      if (i > 0) place.y = Math.max(place.y, group[i - 1].y + gap);
    });
    const moved = group.reduce((sum, place) => sum + place.y - place.elbow[1], 0) / group.length;
    for (const place of group) place.end = [side * (radius + DONUT_LINE - 5), place.y - moved];
  }
  return places;
}

/*
 * drawDonut(box, parts, extra, startedAt) — draws the donut of the Categories card inside
 * "box", replacing what was there. Each slice has a line, in its colour, to its
 * label: the name, and under it the percentage and the euros.
 * Input: parts — the categories above 0, biggest first:
 *        [{ category: 'immobili', value: 1234, percent: '54%', euros: '€ 1.234' }, …].
 *        With none, the ring is all grey, without labels.
 *        extra — how many pixels taller than it needs (app.js, drawCards): the donut
 *        grows as much as its labels allow, and what's left is shared above and below.
 *        startedAt — when the animation started (see play()); left out = no animation.
 * How a slice is drawn: see slicePath() in step 3. A single slice is a whole
 * circle, its outline drawn very thick.
 */
export function drawDonut(box, parts, extra = 0, startedAt = -Infinity) {
  const width = box.clientWidth;
  const chart = svg('svg', { width, class: 'nw-donut-svg', role: 'img' });
  chart.setAttribute('aria-label', parts
    .map((part) => `${t(`nw.cat.${part.category}`)} ${part.percent} ${part.euros}`).join(', '));
  box.replaceChildren(chart); // already on the page, so the texts can be measured

  // 1. The labels, on 2 lines ("Immobili" / "54% € 120.000"), or on 3 when
  //    that leaves too little room. Placed in step 3.
  const makeLabels = (lines) => parts.map((part) => {
    const label = svg('text', { class: 'nw-donut-label' });
    const add = (text, className, newLine) => {
      const span = svg('tspan', newLine ? { class: className, dy: LABEL_LINE } : { class: className, dx: 5 });
      span.textContent = text;
      label.append(span);
      return span;
    };
    add(t(`nw.cat.${part.category}`), 'nw-donut-name', true);
    add(part.percent, 'nw-cat-percent', true).style.color = `var(--color-nw-${part.category})`;
    add(part.euros, 'nw-cat-euro', lines === 3);
    chart.append(label);
    return label;
  });
  const widest = (texts) => Math.max(0, ...texts.map(textWidth));
  const sum = parts.reduce((total, part) => total + part.value, 0);
  const sizes = parts.map((part) => (part.value / sum) * 100);
  let lines = 2;
  let labels = makeLabels(lines);

  // 2. Where everything goes, and how tall the drawing must be. First choice:
  //    every label facing its slice; second: the labels in the 4 corners.
  const widths = labels.map(textWidth);
  const facing = facingLayout(sizes, width / 2, widths, lines * LABEL_LINE);
  let { radius, places } = facing ?? cornerLayout(sizes, width / 2, widest(labels)) ?? {};
  let fullHeight = 0; // the height to fill, 0 = just what's needed
  if (facing && extra > 0) {
    fullHeight = heightOf(radius, places, lines * LABEL_LINE) + extra;
    ({ radius, places } = facingLayout(sizes, width / 2, widths, lines * LABEL_LINE,
      { radius: radius + extra / 2, height: fullHeight }) ?? facing);
  }
  if (!places) {
    const roomFor = (texts) => width - 2 * (DONUT_LINE + widest(texts));
    if (roomFor(labels) < DONUT_SMALL) {
      for (const label of labels) label.remove();
      lines = 3;
      labels = makeLabels(lines);
    }
    radius = Math.max(30, Math.min(DONUT_MAX, roomFor(labels)) / 2);
    places = parts.length > 0 ? donutLayout(sizes, radius, lines * LABEL_LINE + LABEL_GAP) : [];
  }
  const labelH = lines * LABEL_LINE;
  // labelTop(place) — the top edge of a label: around its own middle (facing), or
  // beside its line's end (sides).
  const labelTop = ({ label, end }) => (label ?? end)[1] - labelH / 2;
  const top = Math.min(-radius, ...places.map(labelTop));
  const bottom = Math.max(radius, ...places.map((place) => labelTop(place) + labelH));
  const cx = width / 2;
  const needed = bottom - top;
  const full = Math.max(needed, fullHeight || needed + extra);
  const cy = (full - needed) / 2 - top;
  chart.setAttribute('height', String(full));

  // 3. The ring: its outline is 40% of the radius thick.
  const thick = radius * 0.4;
  const r = radius - thick / 2; // the middle of the outline
  const look = { class: 'nw-donut-ring', 'stroke-width': thick };
  if (parts.length === 0) chart.append(svg('circle', { cx, cy, r, ...look }));
  // slicePath(start, size) — the outline of one slice (both 0–100): along the outer
  // edge, then back along the inner one. The space between two slices has the
  // same width all along: each slice gives up half of DONUT_GAP pixels on each
  // side, which is a smaller angle on the outer edge than on the inner one.
  const slicePath = (start, size) => {
    const [from, to] = [start, start + size].map((share) => (share / 100) * 2 * Math.PI);
    // A tiny slice gives up less, so it can still be seen (at least 0.4%).
    const spare = Math.max(0, (to - from - 0.008 * Math.PI) / 2);
    const point = (angle, R) => `${cx + Math.cos(angle) * R},${cy + Math.sin(angle) * R}`;
    const edge = (R) => {
      const less = Math.min(Math.asin(DONUT_GAP / 2 / R), spare);
      const [a, b] = [from + less, to - less];
      return { first: point(a, R), last: point(b, R), big: b - a > Math.PI ? 1 : 0 };
    };
    const [outer, inner] = [edge(radius), edge(radius - thick)];
    // "A" = an arc: radius, radius, 0, more than half a turn? (1/0), clockwise? (1/0), end.
    return `M${outer.first}A${radius},${radius},0,${outer.big},1,${outer.last}`
      + `L${inner.last}A${radius - thick},${radius - thick},0,${inner.big},0,${inner.first}Z`;
  };
  const slices = []; // the slices, and what appears after them: used in step 4
  const late = [...labels];
  parts.forEach(({ category }, i) => {
    const { start, side, edge, elbow, end, label: middle } = places[i];
    const colour = `stroke: var(--color-nw-${category})`;
    slices.push(parts.length === 1
      ? svg('circle', { cx, cy, r, ...look, style: colour, pathLength: 100 })
      : svg('path', { d: slicePath(start, sizes[i]), style: `fill: var(--color-nw-${category})` }));
    chart.append(slices[i]);

    // The line: out of the slice, then to its label.
    const labelX = cx + (middle ? middle[0] : end[0] + side * 5);
    const line = svg('path', {
      d: `M${cx + edge[0]},${cy + edge[1]}L${cx + elbow[0]},${cy + elbow[1]}L${cx + end[0]},${cy + end[1]}`,
      class: 'nw-donut-line', style: colour,
    });
    chart.append(line);
    late.push(line);

    // The label: every line of text starts (right side), ends (left side) or is
    // centred (facing) at labelX.
    const label = labels[i];
    label.setAttribute('y', String(cy + labelTop(places[i]) - 4)); // the first line goes down by LABEL_LINE
    label.setAttribute('text-anchor', { 1: 'start', 0: 'middle', '-1': 'end' }[side]);
    for (const span of label.children) if (span.hasAttribute('dy')) span.setAttribute('x', String(labelX));
  });

  // 4. The animation: like a fan, all the slices start closed at the first one's
  //    edge and open together, clockwise; then the lines and the labels appear.
  //    A single slice (a circle) is drawn as a dash that gets longer.
  if (parts.length === 0) return;
  play(chart, startedAt, FAN_TIME, (p) => {
    slices.forEach((slice, i) => {
      if (parts.length > 1) {
        slice.setAttribute('d', slicePath(places[0].start + (places[i].start - places[0].start) * p, sizes[i] * p));
      } else if (p < 1) slice.setAttribute('stroke-dasharray', `${100 * p} 100`);
      else slice.removeAttribute('stroke-dasharray');
    });
    const opacity = Math.max(0, (p - LABELS_FROM) / (1 - LABELS_FROM));
    for (const node of late) node.setAttribute('opacity', String(opacity));
  });
}

/*
 * textWidth(label) — how wide a label's widest line is, in pixels.
 * Used by drawDonut(). A part without "dy" continues the line before it.
 */
function textWidth(label) {
  const widths = [];
  for (const span of label.children) {
    const own = span.getComputedTextLength();
    if (span.hasAttribute('dy')) widths.push(own);
    else widths[widths.length - 1] += own + Number(span.getAttribute('dx'));
  }
  return Math.max(...widths);
}
