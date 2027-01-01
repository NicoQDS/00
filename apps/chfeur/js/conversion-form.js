/*
 * =============================================================================
 * apps/chfeur/js/conversion-form.js — the pop-up form of one conversion
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The form to write down a conversion you did (docs/chfeur.md §3.4): CHF, EUR,
 *   date, provider and fee. Choosing a provider writes its fee in the fee field,
 *   where you can change it. The provider's NAME and the fee are saved with the
 *   conversion, so changing the provider later doesn't change old conversions.
 *   With a saved conversion the form changes or deletes it (after asking).
 *   If saving fails, the form stays open with everything you typed (SPEC.md §3.7).
 *   It works like Patrimonio's form (apps/networth/js/entry-form.js).
 *
 * WHO USES IT
 *   apps/chfeur/js/conversions.js calls openConversionForm(). The window itself is
 *   in apps/chfeur/index.html (the "conversion-modal" part).
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { el, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { formatNumber, parseNumber } from '../../networth/js/values.js';
import { saveConversion, deleteConversion } from './db.js';
import { readFee } from './providers-form.js';

// The parts of the form (found once, by their id in index.html).
const input = (id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
const modalEl = document.getElementById('conversion-modal');
const form = document.getElementById('conversion-form');
const chfField = input('cv-chf');
const eurField = input('cv-eur');
const dayField = input('cv-date');
const providerField = /** @type {HTMLSelectElement} */ (/** @type {unknown} */ (document.getElementById('cv-provider')));
const feeField = input('cv-fee');
const saveButton = input('cv-save');
const deleteButton = input('cv-delete');
const confirmBox = document.getElementById('cv-confirm');
const confirmYes = input('cv-delete-yes');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// The biggest amount the database accepts (numeric(14,2)).
const MAX_AMOUNT = 999_999_999_999;

let options = null; // what openConversionForm() was given
let busy = false;   // true while saving or deleting (no double taps)

/*
 * openConversionForm(options) — fills the form and opens it.
 * options:
 *   conversion    — the saved one to change, or null for a new one;
 *   providers     — [{ name, fee_bp }, …], for the drop-down;
 *   lastProvider  — the name a new conversion starts with, if it still exists;
 *   onSaved(conversion) / onDeleted(id) — called after saving / deleting.
 */
export function openConversionForm(given) {
  options = given;
  const { conversion, providers, lastProvider } = options;
  const names = providers.map(({ name }) => name);
  // A saved conversion may have a provider that was renamed or deleted since.
  if (conversion && !names.includes(conversion.provider)) names.unshift(conversion.provider);
  providerField.replaceChildren(...names.map((name) => el('option', { value: name, textContent: name })));

  document.getElementById('conversion-title').textContent = t(conversion ? 'ce.editConversion' : 'ce.newConversion');
  chfField.value = conversion ? formatNumber(conversion.chf) : '';
  eurField.value = conversion ? formatNumber(conversion.eur) : '';
  dayField.max = today(); // no future days
  dayField.value = conversion?.day ?? today();
  if (conversion) {
    providerField.value = conversion.provider;
    feeField.value = formatNumber(conversion.fee_bp);
  } else {
    if (names.includes(lastProvider)) providerField.value = lastProvider;
    fillFee();
  }
  for (const field of form.querySelectorAll('.is-invalid')) field.classList.remove('is-invalid');
  deleteButton.hidden = !conversion;
  confirmBox.hidden = true;
  setBusy(false);
  modal().show();
}

/*
 * fillFee() — writes the chosen provider's fee in the fee field.
 */
function fillFee() {
  const provider = options.providers.find(({ name }) => name === providerField.value);
  if (!provider) return;
  feeField.value = formatNumber(provider.fee_bp);
  feeField.classList.remove('is-invalid');
}
providerField.addEventListener('change', fillFee);

for (const field of [chfField, eurField, dayField, feeField]) {
  field.addEventListener('input', () => field.classList.remove('is-invalid'));
  if (field !== dayField) field.addEventListener('focus', () => field.select()); // typing replaces the old number
}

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
 * readForm() — the conversion ready for the database, or null when a field is
 * wrong (it turns red). Both amounts must be at least 0,01.
 */
function readForm() {
  const amount = (field) => {
    const value = Math.round((parseNumber(field.value) ?? 0) * 100) / 100;
    field.classList.toggle('is-invalid', value <= 0 || value > MAX_AMOUNT);
    return value;
  };
  const fee = readFee(feeField.value);
  const values = { day: dayField.value, chf: amount(chfField), eur: amount(eurField), fee_bp: fee, provider: providerField.value };
  dayField.classList.toggle('is-invalid', values.day === '' || values.day > today());
  feeField.classList.toggle('is-invalid', fee === null);
  providerField.classList.toggle('is-invalid', values.provider === '');
  const wrong = /** @type {HTMLElement} */ (form.querySelector('.is-invalid'));
  wrong?.focus();
  return wrong ? null : values;
}

/*
 * run(work) — saves or deletes (work = an async function), then closes the form.
 * If it fails: a red message, and the form stays open.
 */
async function run(work) {
  if (busy) return;
  setBusy(true);
  try {
    await work();
    modal().hide();
  } catch (error) {
    const message = error?.code === 'gone' ? 'ce.conversionGone' : isNetworkError(error) ? 'errOffline' : 'errGeneric';
    showToast(t(message), { danger: true });
  } finally {
    setBusy(false);
  }
}

// SAVE — preventDefault stops the page from reloading, as a form would do.
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (busy) return;
  const values = readForm();
  if (!values) {
    showToast(t('ce.wrongFields'), { danger: true });
    return;
  }
  run(async () => options.onSaved(await saveConversion(options.conversion?.id ?? null, values)));
});

// DELETE — "Delete" only shows the question; "Yes, delete" does it.
deleteButton.addEventListener('click', () => {
  confirmBox.hidden = false;
  confirmYes.focus();
});
document.getElementById('cv-delete-no').addEventListener('click', () => {
  confirmBox.hidden = true;
  deleteButton.focus();
});
confirmYes.addEventListener('click', () => {
  const { id } = options.conversion;
  run(async () => {
    await deleteConversion(id);
    options.onDeleted(id);
  });
});
