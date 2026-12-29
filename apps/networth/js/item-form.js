/*
 * =============================================================================
 * apps/networth/js/item-form.js — the small form to change an item's amount
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The item form (docs/networth.md §3.4): opened by tapping an item. The title
 *   is the item's name; the only field is its amount (required). Everything
 *   else about an item is fixed in the code (js/items.js).
 *   If saving fails, the form stays open with what you typed, and a red
 *   message says why, so you can just tap Save again (SPEC.md §3.7).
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
import { saveAmount } from './db.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('item-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('item-form'));
const titleEl = document.getElementById('item-modal-title');
const fieldAmount = /** @type {HTMLInputElement} */ (document.getElementById('it-amount'));
const amountError = document.getElementById('it-amount-error'); // red message under the amount
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('it-save'));

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// What the form is working on (set by openItemForm): the item, and what to call
// after a successful save.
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
function parseAmount(text) {
  let s = text.replace(/[\s€]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;  // only digits, one point, optional minus
  return Math.round(Number(s) * 100) / 100;
}

/*
 * openItemForm(options) — opens the form.
 * options:
 *   item — the item to change, as in app.js: { key, name, share, amount, … };
 *   onSaved(key, amount) — called after saving, so app.js can redraw.
 * The title is the name, with the share when it's not 100% ("Conto 50%").
 * Called from app.js when you tap an item.
 */
export function openItemForm({ item, onSaved }) {
  current = { item, onSaved };
  titleEl.textContent = item.share === 1 ? item.name : `${item.name} ${item.share * 100}%`;
  fieldAmount.value = AMOUNT_FIELD.format(item.amount);
  showError(false);
  setBusy(false);
  modal().show();
}

// Once the form is open ("shown.bs.modal" = Bootstrap finished opening it): the
// cursor goes in the amount, all selected, so typing replaces it.
modalEl.addEventListener('shown.bs.modal', () => fieldAmount.select());

/*
 * showError(show) — turns the field red and shows the message under it
 * (true), or removes both (false).
 */
function showError(show) {
  fieldAmount.classList.toggle('is-invalid', show);
  amountError.classList.toggle('d-block', show);
}

/*
 * readAmount() — the amount in the field, or null if it's not a number the
 * database accepts (see parseAmount and MAX_AMOUNT).
 */
function readAmount() {
  const amount = parseAmount(fieldAmount.value);
  return amount !== null && Math.abs(amount) < MAX_AMOUNT ? amount : null;
}

// As soon as the amount is right again, the red mark goes away.
fieldAmount.addEventListener('input', () => {
  if (readAmount() !== null) showError(false);
});

/*
 * setBusy(value) — while the form is saving, Save is disabled; afterwards it
 * works again (except while offline, see updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  saveButton.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * SAVE — runs when you tap Save (or press Enter): the browser "submits" the
 * form, and we take over (preventDefault stops the page from reloading, which
 * is what a form would do by itself).
 */
form.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  if (busy) return;

  const amount = readAmount();
  showError(amount === null);
  if (amount === null) { fieldAmount.focus(); return; }

  setBusy(true);
  try {
    await saveAmount(current.item, amount);
    current.onSaved(current.item.key, amount);
    modal().hide();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    setBusy(false);
  }
});
