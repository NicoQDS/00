/*
 * =============================================================================
 * apps/weight/js/history.js — the list of the saved weights
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The pop-up window behind the clock icon in the bottom bar (docs/weight.md
 *   §3.5): one line per saved day, newest first, with its date and its weight.
 *   Tapping a line opens that day in the form (js/entry-form.js), to correct or
 *   delete it. The other person's days can only be looked at.
 *   It looks and works like Patrimonio's (apps/networth/js/history.js); the styles
 *   are in apps/networth/networth.css.
 *
 * WHO USES IT
 *   apps/weight/js/app.js calls openHistory(). The window itself is in
 *   apps/weight/index.html (the "history-modal" part); its lines are made here.
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';
import { formatKg } from './values.js';

const modalEl = document.getElementById('history-modal');
const listEl = document.getElementById('history-list');

// The Bootstrap modal object, to open / close the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

/*
 * openHistory(entries, onPick) — fills the list and opens the window.
 * Inputs: entries — the saved days, oldest first: [{ day, kg }, …];
 *         onPick(day) — called with the tapped day, once this window has closed;
 *                       null = the lines can't be tapped.
 * Called when you tap the clock in the bottom bar.
 */
export function openHistory(entries, onPick) {
  const lines = [...entries].reverse().map(({ day, kg }) => el(onPick ? 'button' : 'div', {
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
    el('span', { className: 'nw-history-total', textContent: `${formatKg(kg)} kg` }),
    ...(onPick ? [el('i', { className: 'bi bi-chevron-right', 'aria-hidden': 'true' })] : []),
  ]));
  listEl.replaceChildren(...(lines.length > 0 ? lines : [t('wt.empty')]));
  modal().show();
}
