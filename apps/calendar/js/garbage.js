/*
 * =============================================================================
 * apps/calendar/js/garbage.js — the garbage schedule pop-up
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The weekly garbage collection schedule of our two houses, Cartabbia and
 *   Boffalora (docs/calendar.md §3.10), and the code that draws it in the
 *   pop-up opened from the ⋮ menu ("Rifiuti"). Read only: nothing is stored
 *   in the database, the schedule is written right here.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls initGarbage() once when the page starts.
 *   The pop-up itself (#garbage-modal) is in apps/calendar/index.html, and
 *   its look (icons, colours, table) in apps/calendar/calendar.css.
 *
 * HOW TO CHANGE THE SCHEDULE
 *   Edit SCHEDULE below. Each house has a list per weekday, by number:
 *   1 = Monday, 2 = Tuesday, ... 7 = Sunday. A weekday that isn't listed
 *   has no collection (empty cell). Example: Boffalora's Tuesday is
 *     2: ['residuo'],
 *   The names must be from TYPES (just below).
 *
 * HOW TO ADD A NEW GARBAGE TYPE
 *   1. Add its name to TYPES (its place there = its place in a day's cell).
 *   2. Add its picture in calendar.css: a ".waste-NAME::before" rule like the
 *      others.
 *   3. Add its name in both languages in strings.js: 'cal.wasteName' (the
 *      name with a capital first letter, e.g. 'cal.wasteUmido').
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';

// All garbage types, in the order their icons appear in a day's cell
// ("pannolini" = diapers always last).
const TYPES = ['umido', 'plastica', 'carta', 'vetro', 'residuo', 'pannolini'];

// Which garbage is collected on which weekday (1 = Monday ... 7 = Sunday),
// for each house. "ca" = Cartabbia, "bo" = Boffalora (the same short names
// as the night places).
const SCHEDULE = {
  ca: {
    1: ['umido', 'pannolini', 'residuo'],
    4: ['umido', 'residuo'],
    5: ['carta', 'plastica', 'vetro'],
  },
  bo: {
    1: ['umido', 'vetro'],
    2: ['residuo'],
    3: ['carta'],
    4: ['umido', 'plastica'],
  },
};

// The house names, from strings.js (the same ones the night places use).
const HOUSE_NAME = { ca: 'cal.placeCa', bo: 'cal.placeBo' };

// A known week, Monday 5 January 2026 to Sunday 11 January 2026: used only
// to get the weekday names ("lun", "mar", ...) in the chosen language.
const A_WEEK = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08',
  '2026-01-09', '2026-01-10', '2026-01-11'];

/*
 * typeName(type) — the garbage type's name in the chosen language,
 * e.g. typeName('umido') → "Umido" (or "Organic" in English).
 */
function typeName(type) {
  return t(`cal.waste${type[0].toUpperCase()}${type.slice(1)}`);
}

/*
 * typeIcon(type) — the type's picture (calendar.css, .waste-NAME). It is
 * only decoration for screen readers (aria-hidden): they get the names in
 * words instead.
 */
function typeIcon(type) {
  // data-type: which type it is, so a tap can show its name (initGarbage()).
  return el('i', { className: `waste-icon waste-${type}`, 'aria-hidden': 'true', 'data-type': type });
}

/*
 * initGarbage() — draws the pop-up's content once: the table (one row per
 * house, one column per weekday, an icon per garbage type); tapping an
 * icon shows its name.
 * Called by app.js when the page starts.
 */
export function initGarbage() {
  // Only the weekdays with a collection in at least one house get a
  // column (so Saturday and Sunday, with nothing, are left out).
  // n = weekday number, 1 = Monday ... 7 = Sunday.
  const days = [1, 2, 3, 4, 5, 6, 7]
    .filter((n) => Object.values(SCHEDULE).some((week) => week[n]?.length));

  // The table, inside a Bootstrap "card" (white box, thin grey border,
  // rounded corners) like the day rows of the calendar. "garbage-table"
  // (calendar.css) gives the equal columns and the thin grey lines.
  const table = el('table', { className: 'garbage-table' }, [
    // Header row: the weekdays' short names ("lun", "mar", ...).
    el('thead', {}, [el('tr', {},
      days.map((n) => el('th', {
        scope: 'col',
        textContent: formatDate(A_WEEK[n - 1], { weekday: 'short' }),
      })))]),
    // One row per house, its icons in the house's colour (garbage-ca / -bo).
    // The colour tells the houses apart, so there is no house name column
    // (a hidden name cell would still take a column and shift the row):
    // screen readers hear the house in each cell's text instead.
    el('tbody', {}, Object.entries(SCHEDULE).map(([house, week]) =>
      el('tr', { className: `garbage-${house}` },
        days.map((n) => {
          // In TYPES order, whatever the order in SCHEDULE: so the diapers
          // (last in TYPES) are always the last icon of a day.
          const types = TYPES.filter((type) => week[n]?.includes(type));
          return el('td', {}, [
            ...types.map(typeIcon),
            // Screen readers hear e.g. "Boffalora, lunedì: Umido, Vetro".
            ...(types.length
              ? [el('span', {
                className: 'visually-hidden',
                textContent: `${t(HOUSE_NAME[house])}, ${formatDate(A_WEEK[n - 1], { weekday: 'long' })}: ${types.map(typeName).join(', ')}`,
              })]
              : []),
          ]);
        })))),
  ]);

  const body = document.getElementById('garbage-body');
  body.replaceChildren(el('div', { className: 'card garbage-card' }, [table]));

  // No legend: TAPPING an icon shows its name above it, in a small black
  // label (a Bootstrap "tooltip"). Tapping another icon moves the label
  // there; tapping anywhere else, or closing the pop-up, hides it.
  // "manual" = Bootstrap doesn't show / hide it by itself (on a phone there
  // is no mouse to hover with); the code below does.
  const bs = /** @type {any} */ (window).bootstrap;
  let shown = null; // the tooltip on screen now, if any
  const hide = () => { shown?.dispose(); shown = null; };
  body.addEventListener('click', (e) => {
    const icon = /** @type {HTMLElement} */ (e.target).closest('[data-type]');
    hide();
    if (!icon) return;
    shown = new bs.Tooltip(icon, { title: typeName(icon.dataset.type), trigger: 'manual' });
    shown.show();
  });
  document.getElementById('garbage-modal').addEventListener('hide.bs.modal', hide);
}
