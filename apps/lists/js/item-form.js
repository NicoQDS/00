/*
 * =============================================================================
 * apps/lists/js/item-form.js — the pop-up form to add, change or delete an item
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The item form (docs/lists.md §3.4), from top to bottom: emoji (one;
 *   left empty = ⚪) and name (required) on one line, description (optional), group.
 *   Quantity, VA and BO are NOT here: they're changed straight on the list.
 *   It:
 *     - fills the form with an item (to change it) or leaves it empty (new);
 *     - checks it (a name is required; the emoji, if typed, must be ONE emoji);
 *     - saves it in the database (db.js) and tells app.js what changed;
 *     - deletes an item, after asking "Delete this item?" inside the form.
 *   If saving fails, the form stays open with everything you typed, and a
 *   red message says why, so you can just tap Save again (SPEC.md §3.7).
 *   It works like the calendar's event form (apps/calendar/js/event-form.js).
 *
 * WHO USES IT
 *   apps/lists/js/app.js calls openItemForm(). The form itself is written in
 *   apps/lists/index.html (the "item-modal" part).
 *
 * WHAT IS A "MODAL"?
 *   A Bootstrap pop-up window that covers the page (with a dark background)
 *   until it's closed. Bootstrap handles opening, closing (✕, Cancel, or
 *   tapping outside), the animation and keyboard focus; we only call
 *   .show() and .hide().
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { el, showToast, updateOnlineButtons, isOneEmoji } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { saveItem, createItem, deleteItem } from './db.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('item-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('item-form'));
const titleEl = document.getElementById('item-modal-title');
const fieldEmoji = /** @type {HTMLInputElement} */ (document.getElementById('it-emoji'));
const fieldName = /** @type {HTMLInputElement} */ (document.getElementById('it-name'));
const fieldDescription = /** @type {HTMLInputElement} */ (document.getElementById('it-description'));
const fieldGroup = /** @type {HTMLSelectElement} */ (document.getElementById('it-group'));
const emojiError = document.getElementById('it-emoji-error'); // red message under emoji + name
const nameError = document.getElementById('it-name-error');
const deleteButton = /** @type {HTMLButtonElement} */ (document.getElementById('it-delete'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('it-save'));
const confirmBox = document.getElementById('it-confirm-delete');
const confirmYes = /** @type {HTMLButtonElement} */ (document.getElementById('it-delete-yes'));
const confirmNo = document.getElementById('it-delete-no');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// What the form is currently working on (set by openItemForm):
//   current.item      — the item being changed, or null for a new one;
//   current.onSaved   — what to call after a successful save;
//   current.onDeleted — what to call after the item is deleted (or turned
//                       out to be already gone).
let current = null;

// True while the form is talking to the database (no double taps).
let busy = false;

/*
 * openItemForm(options) — opens the form.
 * options:
 *   item      — an item to change, or nothing for a new item;
 *   groups    — all the groups, in alphabetical order (for the group choice);
 *   onSaved(savedItem)  — called after saving, so app.js can redraw;
 *   onDeleted(item)     — called after deleting.
 * Called from app.js when you tap an item's name, or + in the bottom bar.
 */
export function openItemForm({ item = null, groups, onSaved, onDeleted }) {
  current = { item, onSaved, onDeleted };

  // 1. Title of the window; the Delete button only for existing items.
  titleEl.textContent = t(item ? 'lst.editItem' : 'lst.newItem');
  deleteButton.hidden = !item;
  confirmBox.hidden = true;

  // 2. The group choice: "No group" first, then every group. The value of
  //    each choice is the group's id as text ('' = no group).
  fieldGroup.replaceChildren(
    el('option', { value: '', textContent: t('lst.noGroup') }),
    ...groups.map((g) => el('option', { value: String(g.id), textContent: g.name })),
  );

  // 3. Fill in the fields (empty for a new item).
  fieldEmoji.value = item?.emoji ?? '';
  fieldName.value = item?.name ?? '';
  fieldDescription.value = item?.description ?? '';
  fieldGroup.value = item?.group_id ? String(item.group_id) : '';

  // 4. Forget the red marks from a previous use, and show the form.
  showError(fieldEmoji, emojiError, false);
  showError(fieldName, nameError, false);
  setBusy(false);
  modal().show();
}

// A new item: put the cursor in the name field once the form is open
// ("shown.bs.modal" = Bootstrap finished opening it).
modalEl.addEventListener('shown.bs.modal', () => {
  if (!current.item) fieldName.focus();
});

/*
 * showError(field, message, show) — turns a field red and shows its message
 * under the emoji + name line (show = true), or removes both (false).
 */
function showError(field, message, show) {
  field.classList.toggle('is-invalid', show);
  message.classList.toggle('d-block', show); // the message sits outside the field's box
}

// As soon as a field is right again, its red mark goes away.
fieldEmoji.addEventListener('input', () => {
  if (emojiOk()) showError(fieldEmoji, emojiError, false);
});
fieldName.addEventListener('input', () => {
  if (fieldName.value.trim()) showError(fieldName, nameError, false);
});

/*
 * emojiOk() — an empty field is fine (it's saved as ⚪, see readForm),
 * otherwise it must be exactly one emoji.
 */
function emojiOk() {
  return fieldEmoji.value.trim() === '' || isOneEmoji(fieldEmoji.value);
}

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
 * { name, description, emoji, group_id }. Spaces around the texts are
 * removed; an empty description / group becomes null ("nothing"), and an
 * empty emoji becomes ⚪ (every item has an emoji).
 */
function readForm() {
  return {
    name: fieldName.value.trim(),
    description: fieldDescription.value.trim() || null,
    emoji: fieldEmoji.value.trim() || '⚪',
    group_id: fieldGroup.value ? Number(fieldGroup.value) : null,
  };
}

/*
 * showSaveError(error) — the red message after a failed save or delete:
 *   - the item was deleted meanwhile by the other person → "This item no
 *     longer exists", the form closes and app.js removes it from the list;
 *   - no connection → "No connection…";
 *   - anything else → "Something went wrong".
 * In the last two cases the form stays open with what you typed.
 */
function showSaveError(error) {
  if (error?.code === 'gone') {
    showToast(t('lst.itemGone'), { danger: true });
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

  // 1. Check: a name is required; the emoji, if typed, must be one emoji.
  //    Bootstrap's "is-invalid" class gives the field a red border.
  const nameOk = fieldName.value.trim() !== '';
  showError(fieldName, nameError, !nameOk);
  showError(fieldEmoji, emojiError, !emojiOk());
  if (!emojiOk()) { fieldEmoji.focus(); return; }
  if (!nameOk) { fieldName.focus(); return; }

  // 2. Save (a new item starts with quantity "1", docs/lists.md §3.2), then
  //    tell app.js and close the form.
  setBusy(true);
  try {
    const fields = readForm();
    const saved = current.item
      ? await saveItem(current.item.id, fields)
      : await createItem({ ...fields, quantity: '1' });
    current.onSaved(saved);
    modal().hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});

/*
 * DELETE — "Delete" only shows the question "Delete this item?" with
 * "Yes, delete" and "Cancel"; the item is deleted only after "Yes".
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
