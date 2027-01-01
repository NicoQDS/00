/*
 * =============================================================================
 * apps/chfeur/js/providers-form.js — the pop-up window to manage the providers
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The window opened by the labels icon in the bottom bar (docs/chfeur.md §3.3). One
 *   line per provider: name · fee in basis points · 🗑, and at the bottom an
 *   empty line to add a new one. Every change is saved AT ONCE:
 *     - name and fee: when you leave the field or press Enter (an empty name or
 *       a wrong fee goes back to the old one);
 *     - 🗑: asks first, inside the window.
 *   After each save app.js's card is redrawn. If saving fails: a red message, and
 *   the window shows again what the database really has.
 *   It works like Liste's groups window (apps/lists/js/groups-form.js).
 *
 * WHO USES IT
 *   apps/chfeur/js/convert.js calls openProvidersForm(). The window itself is in
 *   apps/chfeur/index.html (the "providers-modal" part).
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { el, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { formatNumber, parseNumber } from '../../networth/js/values.js';
import { loadProviders, createProvider, saveProvider, deleteProvider } from './db.js';

// The parts of the window (found once, by their id in index.html).
const modalEl = document.getElementById('providers-modal');
const rowsEl = document.getElementById('pr-rows');
const newName = /** @type {HTMLInputElement} */ (document.getElementById('pr-new-name'));
const newFee = /** @type {HTMLInputElement} */ (document.getElementById('pr-new-fee'));
const confirmBox = document.getElementById('pr-confirm');
const confirmText = document.getElementById('pr-confirm-text');
const confirmYes = document.getElementById('pr-delete-yes');

// The Bootstrap modal object, to open the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

let list = [];            // the providers, as the database has them
let onChanged = () => {}; // called after every change (set by openProvidersForm)
let toDelete = null;      // the provider waiting for "Yes, delete" (or null)
let busy = false;         // true while a change is being saved (no double taps)

/*
 * readFee(text) — the fee typed in a field, or null when it isn't a number from
 * 0 to 10000 (= 100%). Rounded to 2 decimals, as the database keeps it.
 * Also used by conversion-form.js.
 */
export function readFee(text) {
  const fee = parseNumber(text);
  return fee === null || fee < 0 || fee > 10000 ? null : Math.round(fee * 100) / 100;
}

/*
 * openProvidersForm({ providers, onChanged }) — opens the window.
 * onChanged(providers) is called after every saved change with the whole list.
 */
export function openProvidersForm(given) {
  list = given.providers;
  onChanged = given.onChanged;
  for (const field of [newName, newFee]) {
    field.value = '';
    field.classList.remove('is-invalid');
  }
  closeConfirm();
  drawRows();
  modal().show();
}

/*
 * drawRows() — (re)draws one line per provider, from "list".
 */
function drawRows() {
  rowsEl.replaceChildren(...list.map(({ id, name, fee_bp: fee }) => el('li', { className: 'd-flex align-items-center gap-1', 'data-id': String(id) }, [
    el('input', { type: 'text', className: 'form-control form-control-sm', value: name, maxLength: 50,
      autocomplete: 'off', 'data-field': 'name', 'data-needs-online': '', 'aria-label': t('ce.name') }),
    el('div', { className: 'input-group input-group-sm ce-fee-field' }, [
      el('input', { type: 'text', inputMode: 'decimal', className: 'form-control text-end', value: formatNumber(fee),
        autocomplete: 'off', 'data-field': 'fee_bp', 'data-needs-online': '', 'aria-label': `${t('ce.fee')} ${name}` }),
      el('span', { className: 'input-group-text', textContent: 'bp' }),
    ]),
    el('button', { type: 'button', className: 'btn btn-sm btn-outline-secondary border-0',
      'data-needs-online': '', 'aria-label': `${t('ce.delete')} ${name}` },
    [el('i', { className: 'bi bi-trash', 'aria-hidden': 'true' })]),
  ])));
  updateOnlineButtons(); // new fields start disabled if we're offline
}

/*
 * changed(newList) — keeps the new list, redraws the window and the card.
 */
function changed(newList) {
  list = newList;
  drawRows();
  onChanged(list);
}

/*
 * save(work) — runs a database job (work = an async function giving back the new
 * list). If it fails: a red message saying why, then what the database really
 * has; without a connection, what we had before.
 */
async function save(work) {
  if (busy) return;
  busy = true;
  try {
    changed(await work());
  } catch (error) {
    const message =
      error?.code === '23505' ? 'ce.providerExists' : // name already taken
      error?.code === 'gone' ? 'ce.providerGone' :    // the other person deleted it
      isNetworkError(error) ? 'errOffline' : 'errGeneric';
    showToast(t(message), { danger: true });
    try {
      changed(await loadProviders() ?? list);
    } catch {
      drawRows();
    }
  } finally {
    busy = false;
  }
}

// NAME / FEE — saved when you leave the field or press Enter ("change"). One
// listener on the whole list catches every line.
rowsEl.addEventListener('change', (event) => {
  const input = /** @type {HTMLInputElement} */ (event.target);
  const { field } = input.dataset;
  const id = Number(input.closest('li').dataset.id);
  const before = list.find((provider) => provider.id === id);
  const isFee = field === 'fee_bp';
  const value = isFee ? readFee(input.value) : input.value.trim();
  // A wrong value goes back to the old one; so does a change made while another
  // one is still being saved.
  if (busy || value === null || value === '' || value === before[field]) {
    input.value = isFee ? formatNumber(before.fee_bp) : before.name;
    return;
  }
  save(async () => {
    const saved = await saveProvider(id, { [field]: value });
    return list.map((provider) => (provider.id === id ? saved : provider));
  });
});

// 🗑 — only asks (nothing deleted yet).
rowsEl.addEventListener('click', (event) => {
  const button = /** @type {HTMLElement} */ (event.target).closest('button');
  if (!button) return;
  toDelete = list.find((provider) => provider.id === Number(button.closest('li').dataset.id));
  confirmText.textContent = t('ce.confirmDelete').replace('{name}', () => toDelete.name);
  confirmBox.hidden = false;
  confirmYes.focus();
});
function closeConfirm() {
  confirmBox.hidden = true;
  toDelete = null;
}
document.getElementById('pr-delete-no').addEventListener('click', closeConfirm);
confirmYes.addEventListener('click', () => {
  const provider = toDelete;
  closeConfirm();
  if (!provider) return;
  save(async () => {
    await deleteProvider(provider.id);
    return list.filter(({ id }) => id !== provider.id);
  });
});

// ADD — the empty line at the bottom: the name is required, an empty fee is 0.
function add() {
  const name = newName.value.trim();
  const fee = newFee.value.trim() === '' ? 0 : readFee(newFee.value);
  newName.classList.toggle('is-invalid', name === '');
  newFee.classList.toggle('is-invalid', fee === null);
  if (name === '') { newName.focus(); return; }
  if (fee === null) { newFee.focus(); return; }
  save(async () => {
    const saved = await createProvider({ name, fee_bp: fee });
    newName.value = '';
    newFee.value = '';
    return [...list, saved];
  });
}
document.getElementById('pr-add').addEventListener('click', add);
for (const field of [newName, newFee]) {
  field.addEventListener('input', () => field.classList.remove('is-invalid'));
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); add(); }
  });
}
