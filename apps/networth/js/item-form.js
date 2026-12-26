/*
 * =============================================================================
 * apps/networth/js/item-form.js — the pop-up form to add, change or delete a line
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The item form (docs/networth.md §3.4), from top to bottom: name
 *   (required), category, amount (required) with "counts as" (100% / 50% /
 *   info) next to it, note (optional).
 *   It:
 *     - fills the form with a line (to change it) or leaves it empty (new);
 *     - checks it (name and a valid amount are required);
 *     - saves it in the database (db.js) and tells app.js what changed;
 *     - deletes a line, after asking "Delete this line?" inside the form.
 *   If saving fails, the form stays open with everything you typed, and a
 *   red message says why, so you can just tap Save again (SPEC.md §3.7).
 *   It works like Spesa's item form (apps/lists/js/item-form.js).
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls openItemForm(). The form itself is written
 *   in apps/networth/index.html (the "item-modal" part).
 *
 * WHAT IS A "MODAL"?
 *   A Bootstrap pop-up window that covers the page (with a dark background)
 *   until it's closed. Bootstrap handles opening, closing (✕, Cancel, or
 *   tapping outside), the animation and keyboard focus; we only call
 *   .show() and .hide().
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { saveItem, createItem, deleteItem } from './db.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('item-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('item-form'));
const titleEl = document.getElementById('item-modal-title');
const fieldName = /** @type {HTMLInputElement} */ (document.getElementById('it-name'));
const fieldCategory = /** @type {HTMLSelectElement} */ (document.getElementById('it-category'));
const fieldAmount = /** @type {HTMLInputElement} */ (document.getElementById('it-amount'));
const fieldShare = /** @type {HTMLSelectElement} */ (document.getElementById('it-share'));
const fieldNote = /** @type {HTMLInputElement} */ (document.getElementById('it-note'));
const nameError = document.getElementById('it-name-error');     // red message under the name
const amountError = document.getElementById('it-amount-error'); // red message under the amount
const deleteButton = /** @type {HTMLButtonElement} */ (document.getElementById('it-delete'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('it-save'));
const confirmBox = document.getElementById('it-confirm-delete');
const confirmYes = /** @type {HTMLButtonElement} */ (document.getElementById('it-delete-yes'));
const confirmNo = document.getElementById('it-delete-no');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// What the form is currently working on (set by openItemForm):
//   current.item      — the line being changed, or null for a new one;
//   current.nextSort  — the "sort" number a new line gets (puts it last);
//   current.onSaved   — what to call after a successful save;
//   current.onDeleted — what to call after the line is deleted (or turned
//                       out to be already gone).
let current = null;

// True while the form is talking to the database (no double taps).
let busy = false;

// The biggest amount the database accepts: numeric(14,2) = at most 12 digits
// before the decimal point (supabase/networth.sql).
const MAX_AMOUNT = 1e12;

// Amounts in the field, the Italian way, e.g. 1234.5 → "1234,50"
// (no thousands dot, so it's easy to change).
const AMOUNT_FIELD = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false,
});

/*
 * parseAmount(text) — reads the amount you typed, or null if it's not a number.
 *   - Italian style with a comma: "1.234,56" or "1234,56" → 1234.56
 *     (dots are thousands separators and are removed);
 *   - without a comma, a dot is the decimal point: "1234.56" → 1234.56;
 *   - a minus in front for debts: "-70000" → -70000;
 *   - spaces and a "€" are ignored.
 * Rounded to cents (2 decimals), like the database.
 */
export function parseAmount(text) {
  let s = text.replace(/[\s€]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;  // only digits, one point, optional minus
  return Math.round(Number(s) * 100) / 100;
}

/*
 * openItemForm(options) — opens the form.
 * options:
 *   item      — a line to change, or nothing for a new line;
 *   nextSort  — the "sort" number for a new line;
 *   onSaved(savedItem)  — called after saving, so app.js can redraw;
 *   onDeleted(item)     — called after deleting.
 * Called from app.js when you tap a line, or + in the top bar.
 */
export function openItemForm({ item = null, nextSort = 0, onSaved, onDeleted }) {
  current = { item, nextSort, onSaved, onDeleted };

  // 1. Title of the window; the Delete button only for existing lines.
  titleEl.textContent = t(item ? 'nw.editItem' : 'nw.newItem');
  deleteButton.hidden = !item;
  confirmBox.hidden = true;

  // 2. Fill in the fields (empty for a new line; a new line counts 100%,
  //    in the first category).
  fieldName.value = item?.name ?? '';
  fieldCategory.value = item?.category ?? 'immobili';
  fieldAmount.value = item ? AMOUNT_FIELD.format(item.amount) : '';
  fieldShare.value = String(item?.share ?? 1);
  fieldNote.value = item?.note ?? '';

  // 3. Forget the red marks from a previous use, and show the form.
  showError(fieldName, nameError, false);
  showError(fieldAmount, amountError, false);
  setBusy(false);
  modal().show();
}

// A new line: put the cursor in the name field once the form is open
// ("shown.bs.modal" = Bootstrap finished opening it).
modalEl.addEventListener('shown.bs.modal', () => {
  if (!current.item) fieldName.focus();
});

/*
 * showError(field, message, show) — turns a field red and shows its message
 * under it (show = true), or removes both (false).
 */
function showError(field, message, show) {
  field.classList.toggle('is-invalid', show);
  message.classList.toggle('d-block', show); // the message sits outside the field's box
}

/*
 * amountOk() — true when the amount field holds a number the database
 * accepts (see parseAmount and MAX_AMOUNT).
 */
function amountOk() {
  const amount = parseAmount(fieldAmount.value);
  return amount !== null && Math.abs(amount) < MAX_AMOUNT;
}

// As soon as a field is right again, its red mark goes away.
fieldName.addEventListener('input', () => {
  if (fieldName.value.trim()) showError(fieldName, nameError, false);
});
fieldAmount.addEventListener('input', () => {
  if (amountOk()) showError(fieldAmount, amountError, false);
});

/*
 * setBusy(value) — while the form is saving or deleting, its buttons are
 * disabled; afterwards they work again (except while offline, see
 * updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  for (const button of [saveButton, deleteButton, confirmYes]) button.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * readForm() — the form's contents, ready for the database:
 * { name, category, amount, share, note }. Spaces around the texts are
 * removed; an empty note becomes null ("nothing").
 */
function readForm() {
  return {
    name: fieldName.value.trim(),
    category: fieldCategory.value,
    amount: parseAmount(fieldAmount.value),
    share: Number(fieldShare.value),
    note: fieldNote.value.trim() || null,
  };
}

/*
 * showSaveError(error) — the red message after a failed save or delete:
 *   - the line was deleted meanwhile by the other person → "This line no
 *     longer exists", the form closes and app.js removes it from the card;
 *   - no connection → "No connection…";
 *   - anything else → "Something went wrong".
 * In the last two cases the form stays open with what you typed.
 */
function showSaveError(error) {
  if (error?.code === 'gone') {
    showToast(t('nw.itemGone'), { danger: true });
    current.onDeleted(current.item);
    modal().hide();
    return;
  }
  showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
}

/*
 * SAVE — runs when you tap Save (or press Enter in a field): the browser
 * "submits" the form, and we take over (preventDefault stops the page from
 * reloading, which is what a form would do by itself).
 */
form.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  if (busy) return;

  // 1. Check: a name and a valid amount are required.
  //    Bootstrap's "is-invalid" class gives the field a red border.
  const nameOk = fieldName.value.trim() !== '';
  showError(fieldName, nameError, !nameOk);
  showError(fieldAmount, amountError, !amountOk());
  if (!nameOk) { fieldName.focus(); return; }
  if (!amountOk()) { fieldAmount.focus(); return; }

  // 2. Save (a new line goes last: nextSort), then tell app.js and close.
  setBusy(true);
  try {
    const fields = readForm();
    const saved = current.item
      ? await saveItem(current.item.id, fields)
      : await createItem({ ...fields, sort: current.nextSort });
    current.onSaved(saved);
    modal().hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});

/*
 * DELETE — "Delete" only shows the question "Delete this line?" with
 * "Yes, delete" and "Cancel"; the line is deleted only after "Yes".
 */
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
    await deleteItem(current.item.id);
    current.onDeleted(current.item);
    modal().hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});
