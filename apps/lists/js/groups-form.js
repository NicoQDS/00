/*
 * =============================================================================
 * apps/lists/js/groups-form.js — the pop-up window to manage the groups
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The groups form (docs/lists.md §3.4), opened from ⋮ → Gruppi. One line
 *   per group, in their order:
 *     colour · name · ↑ · ↓ · 🗑
 *   and at the bottom an empty line to add a new group.
 *   Every change is saved AT ONCE, like the quantity on the list:
 *     - colour: when you close the colour picker;
 *     - name: when you leave the field or press Enter (an emptied name goes
 *       back to the old one: a group needs a name);
 *     - ↑ / ↓: the group swaps places with the one above / below it;
 *     - 🗑: asks "Delete the group …?" inside the window; after "Yes" the
 *       group is deleted and its items stay, without a group.
 *   After each save, app.js gets the new groups and redraws the list (badge
 *   names and colours). If saving fails: a red message, and the window
 *   shows again what the database really has.
 *   It looks like the item form (js/item-form.js).
 *
 * WHO USES IT
 *   apps/lists/js/app.js calls openGroupsForm(). The window itself is written
 *   in apps/lists/index.html (the "groups-modal" part).
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { el, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { loadGroups, createGroup, saveGroup, deleteGroup } from './db.js';

// The parts of the window (found once, by their id in index.html).
const modalEl = document.getElementById('groups-modal');
const rowsEl = document.getElementById('gr-rows');            // the group lines
const newColor = /** @type {HTMLInputElement} */ (document.getElementById('gr-new-color'));
const newName = /** @type {HTMLInputElement} */ (document.getElementById('gr-new-name'));
const addButton = document.getElementById('gr-add');
const confirmBox = document.getElementById('gr-confirm-delete');
const confirmText = document.getElementById('gr-confirm-text');
const confirmYes = document.getElementById('gr-delete-yes');
const confirmNo = document.getElementById('gr-delete-no');

// The Bootstrap modal object, to open the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// The colour a new group starts with (light grey); you can change it before "Add".
const NEW_COLOR = '#E0E0E0';

// The groups, in their order (smallest "sort" first), as the database has them.
let list = [];

// What to call after every change, so app.js can redraw (set by openGroupsForm).
let onChanged = () => {};

// The group waiting for "Yes, delete" (or null).
let toDelete = null;

// True while a ↑ / ↓ / add / delete is being saved (no double taps).
let busy = false;

/*
 * openGroupsForm(options) — opens the window.
 * options:
 *   groups         — all the groups, in their order;
 *   onChanged(groups) — called after every saved change with all the
 *                       groups, in their order.
 * Called from app.js when you tap ⋮ → Gruppi.
 */
export function openGroupsForm({ groups, onChanged: callback }) {
  list = [...groups];
  onChanged = callback;
  newName.value = '';
  newName.classList.remove('is-invalid');
  newColor.value = NEW_COLOR;
  closeConfirm();
  drawRows();
  modal().show();
}

/*
 * drawRows() — (re)draws one line per group, from "list".
 * ↑ is disabled on the first group, ↓ on the last.
 */
function drawRows() {
  rowsEl.replaceChildren(...list.map((group, index) => {
    // A small icon button. An always-disabled one (↑ on the first line, ↓ on
    // the last) has no data-needs-online, else updateOnlineButtons() would
    // turn it back on when the phone is online.
    const iconButton = (action, icon, label, disabled = false) => el('button', {
      type: 'button', className: 'btn btn-sm btn-outline-secondary border-0', disabled,
      'data-action': action, ...(disabled ? {} : { 'data-needs-online': '' }), 'aria-label': label,
    }, [el('i', { className: `bi ${icon}`, 'aria-hidden': 'true' })]);
    return el('li', { className: 'd-flex align-items-center gap-1', 'data-id': String(group.id) }, [
      // Colour: the browser's colour picker (Bootstrap "form-control-color").
      el('input', { type: 'color', className: 'form-control form-control-color', value: group.color,
        'data-field': 'color', 'data-needs-online': '', 'aria-label': `${t('lst.color')} ${group.name}` }),
      el('input', { type: 'text', className: 'form-control form-control-sm', value: group.name,
        maxLength: 50, autocomplete: 'off', 'data-field': 'name', 'data-needs-online': '',
        'aria-label': t('lst.name') }),
      iconButton('up', 'bi-arrow-up', t('lst.moveUp'), index === 0),
      iconButton('down', 'bi-arrow-down', t('lst.moveDown'), index === list.length - 1),
      iconButton('delete', 'bi-trash', t('lst.delete')),
    ]);
  }));
  updateOnlineButtons(); // new fields start disabled if we're offline
}

/*
 * changed(newList) — keeps the new groups (sorted by "sort"), redraws the
 * window and tells app.js.
 */
function changed(newList) {
  list = [...newList].sort((a, b) => a.sort - b.sort);
  drawRows();
  onChanged(list);
}

/*
 * failed(error) — after a failed save: a red message saying why, then the
 * window shows again what the database really has (so a half-done ↑ / ↓
 * can't leave it wrong). Without a connection the reload fails too: then
 * it just redraws what we had before.
 */
async function failed(error) {
  const message =
    error?.code === '23505' ? 'lst.groupExists' :        // name already taken
    error?.code === 'gone' ? 'lst.groupGone' :           // the other person deleted it
    isNetworkError(error) ? 'errOffline' : 'errGeneric';
  showToast(t(message), { danger: true });
  try {
    changed(await loadGroups());
  } catch {
    drawRows();
  }
}

/*
 * save(work) — runs a database job (work = an async function giving back
 * the new list of groups), with the busy guard and the error handling above.
 */
async function save(work) {
  if (busy) return;
  busy = true;
  try {
    changed(await work());
  } catch (error) {
    await failed(error);
  } finally {
    busy = false;
  }
}

/*
 * NAME / COLOUR — saved when the field sends "change" (name: you left the
 * field or pressed Enter; colour: you closed the picker). One listener on
 * the whole list catches the changes of every line.
 */
rowsEl.addEventListener('change', (e) => {
  const input = e.target;
  const field = input.dataset.field;
  if (!field) return;
  const id = Number(input.closest('li').dataset.id);
  const before = list.find((g) => g.id === id);
  const value = input.value.trim();
  // An emptied name goes back to the old one (a group needs a name); so
  // does a change made while another save is still running (not saved).
  if (busy || value === '' || value === before[field]) { input.value = before[field]; return; }
  save(async () => {
    const saved = await saveGroup(id, { [field]: value });
    return list.map((g) => (g.id === id ? saved : g));
  });
});

/*
 * ↑ / ↓ / 🗑 — the buttons of each line.
 *   ↑ / ↓: the group and its neighbour swap their "sort" numbers (two saves);
 *   🗑: shows the question "Delete the group …?" (nothing deleted yet).
 */
rowsEl.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const index = list.findIndex((g) => g.id === Number(button.closest('li').dataset.id));
  const group = list[index];

  if (button.dataset.action === 'delete') {
    toDelete = group;
    confirmText.textContent = t('lst.confirmDeleteGroup').replace('{name}', group.name);
    confirmBox.hidden = false;
    confirmYes.focus();
    return;
  }

  const other = list[index + (button.dataset.action === 'up' ? -1 : 1)];
  save(async () => {
    // shortcut: two separate saves; if the second fails, failed() reloads the real order.
    const [a, b] = await Promise.all([
      saveGroup(group.id, { sort: other.sort }),
      saveGroup(other.id, { sort: group.sort }),
    ]);
    return list.map((g) => (g.id === a.id ? a : g.id === b.id ? b : g));
  });
});

/*
 * ADD — the empty line at the bottom: a name is required; the new group
 * goes last (its "sort" is one more than the biggest).
 */
function add() {
  const name = newName.value.trim();
  newName.classList.toggle('is-invalid', name === '');
  if (name === '') { newName.focus(); return; }
  const sort = Math.max(0, ...list.map((g) => g.sort)) + 1;
  save(async () => {
    const saved = await createGroup({ name, color: newColor.value, sort });
    newName.value = '';
    newColor.value = NEW_COLOR;
    return [...list, saved];
  });
}
addButton.addEventListener('click', add);
// Enter in the new name field adds the group too.
newName.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); add(); }
});
newName.addEventListener('input', () => newName.classList.remove('is-invalid'));

/*
 * DELETE — after "Yes, delete": the group goes, its items stay without a
 * group (the database does that; app.js does the same on the page).
 */
function closeConfirm() {
  confirmBox.hidden = true;
  toDelete = null;
}
confirmNo.addEventListener('click', closeConfirm);
confirmYes.addEventListener('click', () => {
  const group = toDelete;
  if (!group) return;
  closeConfirm();
  save(async () => {
    await deleteGroup(group.id);
    return list.filter((g) => g.id !== group.id);
  });
});
