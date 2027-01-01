/*
 * =============================================================================
 * apps/weight/js/entry-form.js — the pop-up form to type in a weight
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Two fields, the date and the weight (docs/weight.md §3.5). It:
 *     - starts on today, with the last saved weight, so you change only a digit;
 *     - saves the weight under the chosen date; a day that already has one is replaced;
 *     - deletes a saved day, after asking.
 *   If saving fails, the form stays open with what you typed (SPEC.md §3.7).
 *   It works like Patrimonio's form (apps/networth/js/entry-form.js).
 *
 * WHO USES IT
 *   apps/weight/js/app.js calls openEntryForm(). The window itself is in
 *   apps/weight/index.html (the "entry-modal" part).
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { saveEntry, deleteDay } from './db.js';
import { formatKg, readKg } from './values.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('entry-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('entry-form'));
const dateField = /** @type {HTMLInputElement} */ (document.getElementById('entry-date'));
const kgField = /** @type {HTMLInputElement} */ (document.getElementById('entry-kg'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('entry-save'));
const deleteButton = /** @type {HTMLButtonElement} */ (document.getElementById('entry-delete'));
const confirmBox = document.getElementById('entry-confirm');
const confirmText = document.getElementById('entry-confirm-text');
const confirmYes = /** @type {HTMLButtonElement} */ (document.getElementById('entry-delete-yes'));
const confirmNo = document.getElementById('entry-delete-no');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

let options = null;   // what openEntryForm() was given
let typed = false;    // true once you've typed a weight
let busy = false;     // true while saving or deleting (no double taps)

/*
 * markWrong(field, wrong) — turns a field red (or back to normal); "aria-invalid"
 * tells screen readers the same. Also used by js/goal-form.js.
 */
export function markWrong(field, wrong) {
  field.classList.toggle('is-invalid', wrong);
  field.setAttribute('aria-invalid', String(wrong));
}

/*
 * openEntryForm(options) — fills the form and opens it.
 * options:
 *   entries — your saved weights, oldest first: [{ day, kg }, …];
 *   day     — the date to start from (today if left out);
 *   onSaved(entry)  — called after saving { day, kg }, so app.js can redraw;
 *   onDeleted(day)  — called after deleting a day.
 * Called when you tap the + in the top bar, or a day in the history (js/history.js).
 */
export function openEntryForm(given) {
  options = given;
  dateField.max = today(); // no future days
  dateField.value = options.day ?? today();
  markWrong(dateField, false);
  fillWeight();
  showDelete();
  setBusy(false);
  modal().show();
}

/*
 * fillWeight() — puts in the starting weight: the one saved on the chosen day, or
 * the last one before it, or else the first one after it. Empty the first time.
 */
function fillWeight() {
  const { entries } = options;
  const start = entries.findLast((entry) => entry.day <= dateField.value) ?? entries[0];
  kgField.value = start ? formatKg(start.kg) : '';
  markWrong(kgField, false);
  typed = false;
}

/*
 * dateOk() — true when the date is filled in and not in the future.
 */
function dateOk() {
  return dateField.value !== '' && dateField.value <= today();
}

/*
 * showDelete() — "Delete" is there only when the chosen day has a saved weight.
 * An open question is closed: it was about another day.
 */
function showDelete() {
  deleteButton.hidden = !options.entries.some((entry) => entry.day === dateField.value);
  confirmBox.hidden = true;
}

// Another date: show that day's weight, unless you've already typed one.
dateField.addEventListener('change', () => {
  showDelete();
  markWrong(dateField, !dateOk());
  if (dateOk() && !typed) fillWeight();
});

kgField.addEventListener('focus', () => kgField.select()); // typing replaces the old number
kgField.addEventListener('input', () => {
  typed = true;
  markWrong(kgField, false);
});
// The window is open: the cursor goes straight into the weight.
modalEl.addEventListener('shown.bs.modal', () => kgField.focus());

/*
 * setBusy(value) — while saving or deleting, the buttons are disabled; afterwards
 * they work again (except while offline, see updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  for (const button of [saveButton, deleteButton, confirmYes]) button.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * send(job) — does a database job (saving or deleting) and closes the form. If it
 * fails, it says why and the form stays open.
 */
async function send(job) {
  setBusy(true);
  try {
    await job();
    modal().hide();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    setBusy(false);
  }
}

/*
 * SAVE — runs when you tap Save (or press Enter in a field). preventDefault
 * stops the page from reloading, which is what a form would do by itself.
 */
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (busy) return;
  const entry = { day: dateField.value, kg: readKg(kgField.value) };
  markWrong(dateField, !dateOk());
  markWrong(kgField, entry.kg === null);
  const wrong = /** @type {HTMLElement} */ (form.querySelector('.is-invalid'));
  if (wrong) {
    wrong.focus();
    showToast(t('wt.wrong'), { danger: true });
    return;
  }
  send(async () => {
    await saveEntry(entry);
    options.onSaved(entry);
  });
});

/*
 * DELETE — "Delete" only shows the question, with the date and "Yes, delete" /
 * "Cancel"; the day is deleted only after "Yes".
 */
deleteButton.addEventListener('click', () => {
  const day = formatDate(dateField.value, { day: 'numeric', month: 'long', year: 'numeric' });
  confirmText.textContent = t('wt.confirmDelete').replace('{day}', day);
  confirmBox.hidden = false;
  confirmYes.focus();
});
confirmNo.addEventListener('click', () => {
  confirmBox.hidden = true;
  deleteButton.focus();
});
confirmYes.addEventListener('click', () => {
  if (busy) return;
  const day = dateField.value;
  send(async () => {
    await deleteDay(day);
    options.onDeleted(day);
  });
});
