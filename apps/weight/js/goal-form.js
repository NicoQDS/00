/*
 * =============================================================================
 * apps/weight/js/goal-form.js — the pop-up form for your goal and your height
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Two optional fields (docs/weight.md §3.6): the weight you would like to reach
 *   and your height, needed for the BMI. An empty field = not set.
 *   If saving fails, the form stays open with what you typed (SPEC.md §3.7).
 *
 * WHO USES IT
 *   apps/weight/js/app.js calls openGoalForm(). The window itself is in
 *   apps/weight/index.html (the "goal-modal" part).
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { formatNumber } from '../../networth/js/values.js';
import { saveProfile } from './db.js';
import { markWrong } from './entry-form.js';
import { readHeight, readKg } from './values.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('goal-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('goal-form'));
const goalField = /** @type {HTMLInputElement} */ (document.getElementById('goal-kg'));
const heightField = /** @type {HTMLInputElement} */ (document.getElementById('goal-height'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('goal-save'));

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

let onSaved = null;   // what to call after saving (see openGoalForm)
let busy = false;     // true while saving (no double taps)

/*
 * openGoalForm(profile, saved) — fills the form and opens it.
 * Inputs: profile — your values now: { goal_kg, height_cm } (null = not set);
 *         saved(profile) — called with the new values after saving.
 * Called when you tap the target in the bottom bar.
 */
export function openGoalForm(profile, saved) {
  onSaved = saved;
  for (const [field, value] of /** @type {[HTMLInputElement, number][]} */ ([
    [goalField, profile.goal_kg], [heightField, profile.height_cm],
  ])) {
    field.value = value === null ? '' : formatNumber(value);
    markWrong(field, false);
  }
  setBusy(false);
  modal().show();
}

for (const field of [goalField, heightField]) {
  field.addEventListener('focus', () => field.select()); // typing replaces the old number
  field.addEventListener('input', () => markWrong(field, false));
}

/*
 * setBusy(value) — while saving, Save is disabled; afterwards it works again
 * (except while offline, see updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  saveButton.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * readField(field, read) — the field's number, or null when it's empty. A wrong
 * value turns the field red. "read" = readKg or readHeight (js/values.js).
 */
function readField(field, read) {
  const number = read(field.value);
  markWrong(field, field.value.trim() !== '' && number === null);
  return number;
}

/*
 * SAVE — runs when you tap Save (or press Enter in a field). preventDefault
 * stops the page from reloading, which is what a form would do by itself.
 */
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const profile = { goal_kg: readField(goalField, readKg), height_cm: readField(heightField, readHeight) };
  const wrong = /** @type {HTMLElement} */ (form.querySelector('.is-invalid'));
  if (wrong) {
    wrong.focus();
    showToast(t('wt.wrong'), { danger: true });
    return;
  }
  setBusy(true);
  try {
    await saveProfile(profile);
    onSaved(profile);
    modal().hide();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    setBusy(false);
  }
});
