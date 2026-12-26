/*
 * =============================================================================
 * apps/lists/js/groups-form.js — the pop-up window to manage the groups
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The groups form (docs/lists.md §3.4), opened from the bottom bar. One line
 *   per group, in alphabetical order:
 *     colour · text colour (A) · name · 🗑
 *   and at the bottom an empty line to add a new group.
 *   Every change is saved AT ONCE, like the quantity on the list:
 *     - colour: when you close the colour picker;
 *     - text colour: tapping the "A" switches the badge text between white
 *       and dark grey (the "A" shows how the badge will look);
 *     - name: when you leave the field or press Enter (an emptied name goes
 *       back to the old one: a group needs a name);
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
import { loadGroups, createGroup, saveGroup, deleteGroup, byGroupName } from './db.js';

// The parts of the window (found once, by their id in index.html).
const modalEl = document.getElementById('groups-modal');
const rowsEl = document.getElementById('gr-rows');            // the group lines
const newColor = /** @type {HTMLInputElement} */ (document.getElementById('gr-new-color'));
const newName = /** @type {HTMLInputElement} */ (document.getElementById('gr-new-name'));
const newText = document.getElementById('gr-new-text');       // the "A" of the new group
const addButton = document.getElementById('gr-add');
const confirmBox = document.getElementById('gr-confirm-delete');
const confirmText = document.getElementById('gr-confirm-text');
const confirmYes = document.getElementById('gr-delete-yes');
const confirmNo = document.getElementById('gr-delete-no');

// The Bootstrap modal object, to open the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// The colour a new group starts with (light grey); you can change it before "Add".
const NEW_COLOR = '#E0E0E0';

// The text colour a new group starts with: white (false); dark grey = true.
let newTextDark = false;

// The groups, in alphabetical order, as the database has them.
let list = [];

// What to call after every change, so app.js can redraw (set by openGroupsForm).
let onChanged = () => {};

// The group waiting for "Yes, delete" (or null).
let toDelete = null;

// True while a change is being saved (no double taps).
let busy = false;

/*
 * paintBadge(badge, group) — gives a badge the group's look: its colour as
 * background, and white or dark grey text (the "dark-text" class, lists.css).
 * Used here for the "A" buttons and by app.js for the badges on the list.
 */
export function paintBadge(badge, { color, text_dark }) {
  badge.style.backgroundColor = color;
  badge.classList.toggle('dark-text', text_dark);
}

/*
 * textButton(group, attrs) — the "A" button: shows the badge look and, when
 * tapped, switches the text colour. aria-pressed = dark text is on.
 */
function textButton(group, attrs) {
  const button = el('button', { type: 'button', className: 'group-badge text-toggle border-0', textContent: 'A',
    'aria-label': t('lst.darkText'), 'aria-pressed': String(group.text_dark), ...attrs });
  paintBadge(button, group);
  return button;
}

/*
 * drawNewText() — repaints the "A" of the new-group line (its colour and
 * text colour), after a change of either.
 */
function drawNewText() {
  paintBadge(newText, { color: newColor.value, text_dark: newTextDark });
  newText.setAttribute('aria-pressed', String(newTextDark));
}

/*
 * openGroupsForm(options) — opens the window.
 * options:
 *   groups         — all the groups, in alphabetical order;
 *   onChanged(groups) — called after every saved change with all the
 *                       groups, in alphabetical order.
 * Called from app.js when you tap the groups icon (bottom bar).
 */
export function openGroupsForm({ groups, onChanged: callback }) {
  list = [...groups];
  onChanged = callback;
  newName.value = '';
  newName.classList.remove('is-invalid');
  newColor.value = NEW_COLOR;
  newTextDark = false;
  drawNewText();
  closeConfirm();
  drawRows();
  modal().show();
}

/*
 * drawRows() — (re)draws one line per group, from "list".
 */
function drawRows() {
  rowsEl.replaceChildren(...list.map((group) => {
    return el('li', { className: 'd-flex align-items-center gap-1', 'data-id': String(group.id) }, [
      // Colour: the browser's colour picker (Bootstrap "form-control-color").
      el('input', { type: 'color', className: 'form-control form-control-color', value: group.color,
        'data-field': 'color', 'data-needs-online': '', 'aria-label': `${t('lst.color')} ${group.name}` }),
      // "A": white / dark grey text (tap = switch, saved at once).
      textButton(group, { 'data-action': 'text', 'data-needs-online': '' }),
      el('input', { type: 'text', className: 'form-control form-control-sm', value: group.name,
        maxLength: 50, autocomplete: 'off', 'data-field': 'name', 'data-needs-online': '',
        'aria-label': t('lst.name') }),
      // 🗑: a small icon button.
      el('button', { type: 'button', className: 'btn btn-sm btn-outline-secondary border-0',
        'data-action': 'delete', 'data-needs-online': '', 'aria-label': t('lst.delete') },
      [el('i', { className: 'bi bi-trash', 'aria-hidden': 'true' })]),
    ]);
  }));
  updateOnlineButtons(); // new fields start disabled if we're offline
}

/*
 * changed(newList) — keeps the new groups (in alphabetical order, so a
 * renamed or new group moves to its place), redraws the window and tells
 * app.js.
 */
function changed(newList) {
  list = [...newList].sort(byGroupName);
  drawRows();
  onChanged(list);
}

/*
 * failed(error) — after a failed save: a red message saying why, then the
 * window shows again what the database really has. Without a connection the reload fails too: then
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
 * 🗑 — shows the question "Delete the group …?" (nothing deleted yet).
 */
rowsEl.addEventListener('click', (e) => {
  // "A": switch the text colour of this group and save it.
  const text = e.target.closest('button[data-action="text"]');
  if (text) {
    const id = Number(text.closest('li').dataset.id);
    const before = list.find((g) => g.id === id);
    save(async () => {
      const saved = await saveGroup(id, { text_dark: !before.text_dark });
      return list.map((g) => (g.id === id ? saved : g));
    });
    return;
  }
  const button = e.target.closest('button[data-action="delete"]');
  if (!button) return;
  const group = list.find((g) => g.id === Number(button.closest('li').dataset.id));
  toDelete = group;
  confirmText.textContent = t('lst.confirmDeleteGroup').replace('{name}', group.name);
  confirmBox.hidden = false;
  confirmYes.focus();
});

/*
 * ADD — the empty line at the bottom: a name is required; the new group
 * takes its place in alphabetical order.
 */
function add() {
  const name = newName.value.trim();
  newName.classList.toggle('is-invalid', name === '');
  if (name === '') { newName.focus(); return; }
  save(async () => {
    const saved = await createGroup({ name, color: newColor.value, text_dark: newTextDark });
    newName.value = '';
    newColor.value = NEW_COLOR;
    newTextDark = false;
    drawNewText();
    return [...list, saved];
  });
}
addButton.addEventListener('click', add);
// The new group's "A": switch white / dark grey; picking a colour repaints it.
newText.addEventListener('click', () => { newTextDark = !newTextDark; drawNewText(); });
newColor.addEventListener('input', drawNewText);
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
