/*
 * =============================================================================
 * apps/calendar/js/settings.js — ⚙️ Settings: the night places (docs/calendar.md §3.2)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The ⚙️ button in the top bar opens a pop-up window (a Bootstrap
 *   "modal", written in apps/calendar/index.html) with two "pages":
 *     1. the LIST of places: tap one to change it, ↑ ↓ to change the order
 *        (the same order as in the day sheet), "+ Aggiungi luogo";
 *     2. the FORM of one place: name, colour, "counts as vacation", Save,
 *        and Delete. A place still used by some days can't simply be
 *        deleted (the database refuses it): the form asks which other place
 *        to put on those days, replaces it there, then deletes it.
 *   After every change, app.js reloads its data (onChanged), so the badges,
 *   the day sheet and the vacation counter show the new places at once.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls initSettings() once when the calendar starts.
 * =============================================================================
 */

import { isNetworkError } from '../../../core/js/supabase.js';
import { t } from '../../../core/js/i18n.js';
import { el, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { savePlace, savePlaceSort, countPlaceDays, replacePlace, deletePlace } from './db.js';

// The parts of the window (found once, by their id in index.html).
const modalEl = document.getElementById('settings-modal');
const listView = document.getElementById('set-list-view');
const placeList = document.getElementById('set-places');
const addButton = document.getElementById('set-add-place');
const form = document.getElementById('set-place-form');
const formTitle = document.getElementById('set-form-title');
const fieldName = document.getElementById('set-name');
const fieldColor = document.getElementById('set-color');
const fieldVacation = document.getElementById('set-vacation');
const deleteButton = document.getElementById('set-delete');
const backButton = document.getElementById('set-back');
const confirmBox = document.getElementById('set-confirm');
const confirmText = document.getElementById('set-confirm-text');
const replaceBox = document.getElementById('set-replace-box');
const replaceSelect = document.getElementById('set-replace');
const confirmYes = document.getElementById('set-delete-yes');
const confirmNo = document.getElementById('set-delete-no');

// The colour a new place starts with (grey); you change it with the picker.
const NEW_PLACE_COLOR = '#adb5bd';

// Given by app.js in initSettings():
let getPlaces;    // () → the places, in their order
let placeBadge;   // (place) → its coloured badge, as on the day rows
let onChanged;    // () → reloads the calendar's data (gives back a promise)

// The place being changed in the form, or null for a new one.
let editing = null;

// True while talking to the database (no double taps).
let busy = false;

/*
 * initSettings({ getPlaces, placeBadge, onChanged }) — gets the window ready
 * (see the variables above for what app.js gives).
 */
export function initSettings(options) {
  ({ getPlaces, placeBadge, onChanged } = options);
  // Every time the window opens, it starts on the list.
  modalEl.addEventListener('show.bs.modal', showList);
  addButton.addEventListener('click', () => showForm(null));
  backButton.addEventListener('click', showList);
  form.addEventListener('submit', save);
  deleteButton.addEventListener('click', askDelete);
  confirmNo.addEventListener('click', () => { confirmBox.hidden = true; });
  confirmYes.addEventListener('click', confirmDelete);
  fieldName.addEventListener('input', () => fieldName.classList.remove('is-invalid'));
}

// ===========================================================================
// 1. THE LIST OF PLACES
// ===========================================================================

/*
 * showList() — shows the list page and (re)draws it: one row per place
 * with its badge (and "🏖" if it counts as vacation), then ↑ and ↓.
 * The first place has no "up", the last one no "down".
 */
function showList() {
  form.hidden = true;
  listView.hidden = false;
  const places = getPlaces();
  placeList.replaceChildren(...places.map((place, i) => el('div', {
    className: 'list-group-item d-flex align-items-center gap-2',
  }, [
    // The badge and the vacation mark: tapping them opens the form.
    el('button', {
      type: 'button',
      className: 'btn border-0 p-0 flex-grow-1 text-start d-flex align-items-center gap-2',
      'aria-label': `${t('cal.editPlace')}: ${place.name}`,
      onclick: () => showForm(place),
    }, [
      placeBadge(place),
      ...(place.is_vacation ? [el('span', { className: 'small text-body-secondary', textContent: `🏖 ${t('cal.countsVacation')}` })] : []),
    ]),
    moveButton('bi-arrow-up', 'cal.moveUp', i === 0, () => move(i, i - 1)),
    moveButton('bi-arrow-down', 'cal.moveDown', i === places.length - 1, () => move(i, i + 1)),
  ])));
  updateOnlineButtons();
  setBusy(busy);
}

/*
 * moveButton(icon, label, disabled, onclick) — one small ↑ or ↓ button.
 */
function moveButton(icon, label, disabled, onclick) {
  const button = el('button', {
    type: 'button',
    className: 'btn btn-sm btn-outline-secondary',
    'aria-label': t(label),
    'data-needs-online': '',
    onclick,
  }, [el('i', { className: `bi ${icon}`, 'aria-hidden': 'true' })]);
  if (disabled) button.dataset.edge = ''; // stays disabled even when online (see setBusy)
  return button;
}

/*
 * move(from, to) — swaps a place with its neighbour (↑ or ↓).
 * The two places swap spots in the list, then every place gets its new
 * position as its "sort" number (1, 2, 3…). Only the places whose number
 * really changes are saved. Renumbering the whole list (instead of only
 * swapping two numbers) also repairs gaps (2, 3, 4 after a delete) and
 * duplicates, which would otherwise mix up the order.
 */
async function move(from, to) {
  const places = [...getPlaces()]; // a copy, so the real list isn't changed here
  [places[from], places[to]] = [places[to], places[from]];
  await run(() => Promise.all(places
    .map((place, i) => ({ place, sort: i + 1 }))
    .filter(({ place, sort }) => place.sort !== sort)
    .map(({ place, sort }) => savePlaceSort(place.id, sort))));
  showList();
}

// ===========================================================================
// 2. THE FORM OF ONE PLACE
// ===========================================================================

/*
 * showForm(place) — shows the form page, filled in with that place (or
 * empty, for a new one: no name, grey, not vacation). Delete only for an
 * existing place.
 */
function showForm(place) {
  editing = place;
  listView.hidden = true;
  form.hidden = false;
  confirmBox.hidden = true;
  formTitle.textContent = t(place ? 'cal.editPlace' : 'cal.newPlace');
  fieldName.value = place?.name ?? '';
  fieldName.classList.remove('is-invalid');
  // The colour picker only understands lowercase "#rrggbb".
  fieldColor.value = (place?.color ?? NEW_PLACE_COLOR).toLowerCase();
  fieldVacation.checked = place?.is_vacation ?? false;
  deleteButton.hidden = !place;
  updateOnlineButtons();
  setBusy(busy);
  fieldName.focus();
}

/*
 * save(submitEvent) — Save (or Enter in the name field). The name is
 * required; a new place goes at the end of the list.
 */
async function save(submitEvent) {
  submitEvent.preventDefault();
  const name = fieldName.value.trim();
  if (!name) {
    fieldName.classList.add('is-invalid');
    fieldName.focus();
    return;
  }
  const fields = { name, color: fieldColor.value, is_vacation: fieldVacation.checked };
  if (!editing) {
    // The new place's position: one after the highest "sort" there is.
    fields.sort = Math.max(0, ...getPlaces().map((p) => p.sort)) + 1;
  }
  if (await run(() => savePlace(fields, editing?.id))) showList();
}

/*
 * askDelete() — Delete: first counts on how many days the place is used.
 *   - not used → "Delete this place?";
 *   - used → "used on N days: choose which place to put there instead",
 *     with a list of the other places (the first one already chosen).
 * Nothing is deleted until you tap "Sì, elimina".
 */
async function askDelete() {
  let used = 0;
  if (!(await run(async () => { used = await countPlaceDays(editing.id); }, false))) return;
  const others = getPlaces().filter((p) => p.id !== editing.id);
  replaceBox.hidden = used === 0;
  replaceSelect.replaceChildren(...others.map((p) => el('option', { value: p.id, textContent: p.name })));
  if (used === 0) confirmText.textContent = t('cal.confirmDeletePlace');
  else if (used === 1) confirmText.textContent = t('cal.placeUsedOne'); // "1 giorno", not "1 giorni"
  else confirmText.textContent = t('cal.placeUsed').replace('{n}', used);
  // A used place with no other place to put there can't be deleted.
  if (used > 0 && others.length === 0) confirmYes.dataset.edge = '';
  else delete confirmYes.dataset.edge;
  confirmBox.hidden = false;
  setBusy(false);
}

/*
 * confirmDelete() — "Sì, elimina": if the place is used, its days first get
 * the chosen place, then the place is deleted.
 */
async function confirmDelete() {
  const used = !replaceBox.hidden;
  const ok = await run(async () => {
    if (used) await replacePlace(editing.id, Number(replaceSelect.value));
    await deletePlace(editing.id);
  });
  if (ok) showList();
}

// ===========================================================================
// HELPERS
// ===========================================================================

/*
 * run(work, reload = true) — does one database job ("work") with the
 * buttons disabled, then (if reload) lets app.js reload its data.
 * On a problem it shows a red message, in plain words:
 *   - a name that already exists → "A place with this name already exists";
 *   - no connection → "No connection…"; anything else → "Something went wrong".
 * Gives back true if it worked.
 */
async function run(work, reload = true) {
  if (busy) return false;
  setBusy(true);
  try {
    await work();
    if (reload) await onChanged();
    return true;
  } catch (error) {
    if (error?.code === '23505') {
      fieldName.classList.add('is-invalid');
      showToast(t('cal.placeNameTaken'), { danger: true });
    } else {
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    }
    return false;
  } finally {
    setBusy(false);
  }
}

/*
 * setBusy(value) — disables every button of the window while busy; when
 * done, puts back the normal state (updateOnlineButtons: disabled only
 * while offline). Buttons marked data-edge (↑ on the first place, ↓ on the
 * last, "delete" when it's impossible) always stay disabled.
 */
function setBusy(value) {
  busy = value;
  const buttons = modalEl.querySelectorAll('.modal-body button');
  if (value) for (const button of buttons) button.disabled = true;
  else {
    for (const button of buttons) button.disabled = false;
    updateOnlineButtons();
  }
  for (const button of modalEl.querySelectorAll('[data-edge]')) button.disabled = true;
}
