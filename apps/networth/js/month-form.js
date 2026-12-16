/*
 * =============================================================================
 * apps/networth/js/month-form.js — the small form to correct or delete a month
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The month form (docs/networth.md §3.5): opened by tapping a month in the
 *   Storico card. The title is the month ("novembre 2026"); the only field is
 *   its net worth, which can be corrected. The month itself can't be changed.
 *   Delete asks "Delete this month?" inside the form first.
 *   It works like the item form (js/item-form.js): if saving fails, the form
 *   stays open with what you typed and a red message says why.
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls openMonthForm(). The form itself is written
 *   in apps/networth/index.html (the "month-modal" part).
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { updateMonthValue, deleteMonth } from './db.js';
import { parseAmount } from './item-form.js'; // the same way of reading an amount

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('month-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('month-form'));
const titleEl = document.getElementById('month-modal-title');
const fieldValue = /** @type {HTMLInputElement} */ (document.getElementById('mo-value'));
const valueError = document.getElementById('mo-value-error');
const deleteButton = /** @type {HTMLButtonElement} */ (document.getElementById('mo-delete'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('mo-save'));
const confirmBox = document.getElementById('mo-confirm-delete');
const confirmYes = /** @type {HTMLButtonElement} */ (document.getElementById('mo-delete-yes'));
const confirmNo = document.getElementById('mo-delete-no');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// What the form is working on (set by openMonthForm):
//   current.row       — the month: { month: '2026-11-01', net_worth };
//   current.onSaved   — called with the month as saved;
//   current.onDeleted — called with the month after it's deleted (or gone).
let current = null;

// True while the form is talking to the database (no double taps).
let busy = false;

// The biggest amount the database accepts (numeric(14,2)), as in item-form.js.
const MAX_AMOUNT = 1e12;

// The value in the field, the Italian way, e.g. 1234.5 → "1234,50".
const AMOUNT_FIELD = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false,
});

/*
 * openMonthForm(options) — opens the form for one saved month.
 * options: row, onSaved(savedRow), onDeleted(row).
 * Called from app.js when you tap a month in the Storico card.
 */
export function openMonthForm({ row, onSaved, onDeleted }) {
  current = { row, onSaved, onDeleted };
  titleEl.textContent = formatDate(row.month, { month: 'long', year: 'numeric' });
  fieldValue.value = AMOUNT_FIELD.format(row.net_worth);
  confirmBox.hidden = true;
  showError(false);
  setBusy(false);
  modal().show();
}

/*
 * valueOk() — true when the field holds a number the database accepts.
 */
function valueOk() {
  const value = parseAmount(fieldValue.value);
  return value !== null && Math.abs(value) < MAX_AMOUNT;
}

/*
 * showError(show) — turns the field red and shows its message (true), or
 * removes both (false).
 */
function showError(show) {
  fieldValue.classList.toggle('is-invalid', show);
  valueError.classList.toggle('d-block', show);
}
fieldValue.addEventListener('input', () => {
  if (valueOk()) showError(false);
});

/*
 * setBusy(value) — buttons disabled while saving or deleting (see item-form.js).
 */
function setBusy(value) {
  busy = value;
  for (const button of [saveButton, deleteButton, confirmYes]) button.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * showSaveError(error) — the red message after a failed save or delete
 * (the same three cases as in item-form.js: gone / no connection / other).
 */
function showSaveError(error) {
  if (error?.code === 'gone') {
    showToast(t('nw.monthGone'), { danger: true });
    current.onDeleted(current.row);
    modal().hide();
    return;
  }
  showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
}

// SAVE — tap Save or press Enter: check the value, save it, close.
form.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  if (busy) return;
  if (!valueOk()) { showError(true); fieldValue.focus(); return; }
  setBusy(true);
  try {
    const saved = await updateMonthValue(current.row.month, parseAmount(fieldValue.value));
    current.onSaved(saved);
    modal().hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});

// DELETE — "Delete" only shows the question; "Yes, delete" deletes.
deleteButton.addEventListener('click', () => {
  confirmBox.hidden = false;
  confirmYes.focus();
});
confirmNo.addEventListener('click', () => {
  confirmBox.hidden = true;
  deleteButton.focus();
});
confirmYes.addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await deleteMonth(current.row.month);
    current.onDeleted(current.row);
    modal().hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});
