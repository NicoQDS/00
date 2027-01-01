/*
 * =============================================================================
 * apps/networth/js/history.js — the list of the saved days
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The pop-up window behind the clock icon in the bottom bar (docs/networth.md
 *   §3.5): one line per saved day, newest first, with its date and its net worth.
 *   Tapping a line opens that day in the form (js/entry-form.js), to look at
 *   its values or correct them. The other person's days, and the two added up,
 *   can only be looked at.
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls openHistory(). The window itself is in
 *   apps/networth/index.html (the "history-modal" part); its lines are made here.
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';

const modalEl = document.getElementById('history-modal');
const listEl = document.getElementById('history-list');

// The Bootstrap modal object, to open / close the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

/*
 * openHistory(options) — fills the list and opens the window.
 * options:
 *   days  — the saved days, oldest first (js/values.js, toDays);
 *   money — turns a number into text, "€ 12.345" (js/app.js);
 *   onPick(day) — called with the tapped day, once this window has closed;
 *                 null = the lines can't be tapped.
 * Called when you tap the clock in the bottom bar.
 */
export function openHistory({ days, money, onPick }) {
  const lines = [...days].reverse().map(({ day, net_worth: total }) => el(onPick ? 'button' : 'div', {
    className: `list-group-item nw-history-line${onPick ? ' list-group-item-action' : ''}`,
    ...(onPick && {
      type: 'button',
      onclick: () => {
        // Two windows can't be open together: the form waits for this one to close.
        modalEl.addEventListener('hidden.bs.modal', () => onPick(day), { once: true });
        modal().hide();
      },
    }),
  }, [
    el('span', { textContent: formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' }) }),
    el('span', { className: `nw-history-total${total < 0 ? ' is-negative' : ''}`, textContent: money(total) }),
    ...(onPick ? [el('i', { className: 'bi bi-chevron-right', 'aria-hidden': 'true' })] : []),
  ]));
  listEl.replaceChildren(...(lines.length > 0 ? lines : [t('nw.historyEmpty')]));
  modal().show();
}
