/*
 * =============================================================================
 * apps/lists/js/app.js — the logic of the Liste page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/lists/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the groups and the shopping-list items from the database;
 *     3. draws the list: for each group a vertical coloured band with its
 *        name and, beside it, one line per item, by name; items with BOTH VA and BO
 *        ticked are faded to light grey;
 *     4. handles the filters (Tutti / VA / BO, the group filter you get by
 *        tapping a group's band, and the search);
 *     5. saves the quantity and the VA / BO ticks you change on the list;
 *     6. opens the item form (js/item-form.js): tap an item's name to
 *        change or delete it, + in the bottom bar to add one;
 *     7. opens the groups form (js/groups-form.js) from the groups icon (bottom bar).
 *   Spec: docs/lists.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, el,
 *     retry, toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/item-form.js for the item form,
 *     js/groups-form.js for the groups form, js/strings.js for this app's texts.
 *
 * WORDS USED BELOW
 *   - "Map": a list of pairs (key → value), here id → group / item, so we
 *     can find one quickly by its id.
 *   - "async" / "await": see the top of apps/calendar/js/app.js.
 * =============================================================================
 */

import { requirePage, isNetworkError } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations } from '../../../core/js/i18n.js';
import { showView, renderMenu, el, withRetry, showToast, updateOnlineButtons, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadGroups, loadItems, loadMyPerson, saveItem } from './db.js';
import { openItemForm } from './item-form.js';
import { openGroupsForm, paintBadge } from './groups-form.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'lists';

// -----------------------------------------------------------------------------
// THE PAGE'S DATA (kept in memory while the page is open)
// -----------------------------------------------------------------------------
const groups = new Map(); // group id → { id, name, color }, in alphabetical order
const items = new Map();  // item id → { id, name, description, emoji, quantity, va, bo, group_id }

// The filters chosen right now:
//   houseFilter — 'all', 'va' (only items with VA NOT ticked yet, i.e.
//                 still to buy for Varese) or 'bo' (the same for Boffalora);
//   groupFilter — a group id (only that group's items), or null for all;
//   searchText  — only items whose name or description contains it, already
//                 simplified by plain() below; '' = no search.
let houseFilter = 'all';
let groupFilter = null;
let searchText = '';

// The quantity shown when an item has none saved, and saved when you empty
// the field (docs/lists.md §3.2).
const DEFAULT_QTY = '1';

// Elements of the page we use often.
const itemList = document.getElementById('item-list');
const groupChip = document.getElementById('group-filter');
const searchButton = document.getElementById('btn-search');
const searchRow = document.getElementById('search-row');
const searchField = document.getElementById('search-text');

/*
 * isDone(item) — true when BOTH VA and BO are ticked: the line is then
 * faded to light grey (docs/lists.md §3.3).
 */
function isDone(item) {
  return item.va && item.bo;
}

/*
 * byName(a, b) — alphabetical by name, the Italian way ("localeCompare"
 * knows that "è" sorts with "e", and ignores capitals). Used by
 * byGroupThenName() below, for groups and for items.
 */
function byName(a, b) {
  return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
}

/*
 * byGroupThenName(a, b) — the order of the list (every filter): by the
 * group's name (alphabetical, the Italian way), and inside the same group
 * by the item's name. Items with no group go after all the groups.
 */
function byGroupThenName(a, b) {
  const groupA = groups.get(a.group_id);
  const groupB = groups.get(b.group_id);
  if (groupA !== groupB) {
    if (!groupA) return 1;   // a has no group → after b
    if (!groupB) return -1;  // b has no group → after a
    const order = byName(groupA, groupB); // groups have a "name" too, so byName works
    if (order !== 0) return order;
  }
  return byName(a, b);
}

/*
 * plain(text) — the text in small letters and without accents, so searching
 * "caffe" also finds "Caffè". normalize('NFD') splits "è" into "e" + its
 * accent; the replace then removes the accents (\p{M} = accent marks).
 */
function plain(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/*
 * visibleItems() — the items to show, in the order to show them:
 *   1. keep only those matching the filters (house, group and search);
 *   2. sort them by group, then by name (byGroupThenName), with every
 *      filter. Finished items (both ticked) stay in their place, only
 *      greyed out.
 */
function visibleItems() {
  return [...items.values()].filter((item) =>
    (houseFilter === 'all' || !item[houseFilter]) &&      // VA / BO filter: only the NOT-ticked ones
    (groupFilter === null || item.group_id === groupFilter) &&
    (searchText === '' || plain(`${item.name} ${item.description ?? ''}`).includes(searchText)))
    .sort(byGroupThenName);
}

/*
 * groupBlock(group, lines, withBand) — builds the <li> of one group: on the
 * left a vertical coloured band with the group's full name (in capitals via
 * lists.css), as tall as all the group's items; on the right the items.
 * Inputs: group    — the group, or undefined for the items without one;
 *         lines    — the <li> of its items (itemLine);
 *         withBand — false = no band, only the items.
 * Tapping the band shows only that group's items (see listenToTaps: the
 * button carries the group id in data-group).
 * No group → a grey band with "Nessun gruppo", which can't be tapped.
 */
function groupBlock(group, lines, withBand) {
  const list = el('ul', { className: 'group-items list-unstyled' }, lines);
  if (!withBand) return el('li', { className: 'group-block' }, [list]);

  // The name has its own <span>: lists.css turns it and keeps it in view.
  const name = el('span', { className: 'group-band-name',
    textContent: group ? group.name : t('lst.noGroup') });
  let band;
  if (group) {
    band = el('button', { type: 'button', className: 'group-badge group-band border-0',
      'data-group': String(group.id) }, [name]);
    paintBadge(band, group);
  } else {
    band = el('div', { className: 'group-badge group-band dark-text' }, [name]);
  }
  return el('li', { className: 'group-block' }, [band, list]);
}

/*
 * itemLine(item) — builds the <li> of one item:
 *   (tapping the name opens the item form, see listenToTaps)
 *   emoji + name + description · quantity · VA · BO
 * The quantity and the checkboxes are changed straight on the list (see
 * listenToChanges). "data-needs-online" disables them while offline
 * (updateOnlineButtons() in core/js/ui.js), so nothing is lost.
 */
function itemLine(item) {
  // 1. Emoji (⚪ for an old item saved without one), then the name.
  const top = el('div', { className: 'item-top' }, [
    // The name is a button: tapping it opens the item form (listenToTaps).
    el('span', { className: 'item-emoji', textContent: item.emoji || '⚪' }),
    el('button', { type: 'button', className: 'item-name', textContent: item.name }),
    // The description (if any), on the same line, small and grey.
    ...(item.description ? [el('span', { className: 'item-desc', textContent: item.description })] : []),
  ]);

  // 2. The first block: the line above (it takes all the free space).
  const main = el('div', { className: 'item-main' }, [
    top,
  ]);

  // 3. Quantity: a small text field (Bootstrap "form-control-sm").
  //    No quantity saved yet → it shows "1" (DEFAULT_QTY).
  const qty = el('input', { className: 'form-control form-control-sm item-qty', type: 'text', maxLength: 50,
    value: item.quantity ?? DEFAULT_QTY, 'data-field': 'quantity', 'data-needs-online': '',
    'aria-label': t('lst.quantity') });

  // 4. One checkbox (Bootstrap "form-check-input") for VA and one for BO.
  const check = (house) => el('div', { className: 'item-check' }, [
    el('input', { className: `form-check-input check-${house}`, type: 'checkbox', checked: item[house],
      'data-field': house, 'data-needs-online': '', 'aria-label': house.toUpperCase() }),
  ]);

  // 5. Put it all together: the text, the quantity, and the VA and BO
  //    checkboxes at the right end.
  //    "is-done" fades the whole line to light grey (lists.css).
  const line = el('li', { className: `item${isDone(item) ? ' is-done' : ''}`, 'data-id': String(item.id) }, [
    main, qty, check('va'), check('bo'),
  ]);

  // 6. The group's colour, for the borders of the text frame and of the
  //    quantity field (lists.css reads it as "--group-color"). No group →
  //    not set, and the borders stay grey.
  const group = groups.get(item.group_id);
  if (group) line.style.setProperty('--group-color', group.color);
  return line;
}

/*
 * drawList() — (re)draws the whole shopping list with the current filters.
 * Called when the page opens and whenever a filter changes.
 * ~130 short lines: redrawing all of them is instant, so no cleverness needed.
 */
function drawList() {
  const shown = visibleItems();
  // 1. Cut the sorted items into groups: a new one starts at every item
  //    whose group differs from the item before.
  const blocks = [];
  shown.forEach((item, i) => {
    if (i === 0 || item.group_id !== shown[i - 1].group_id) {
      blocks.push({ group: groups.get(item.group_id), lines: [] });
    }
    blocks[blocks.length - 1].lines.push(itemLine(item));
  });
  // 2. Draw them, each with its band. No band while only one group is
  //    shown: the "✕ group" chip already says which one.
  itemList.replaceChildren(...(blocks.length > 0
    ? blocks.map(({ group, lines }) => groupBlock(group, lines, groupFilter === null))
    : [el('li', { className: 'p-3 text-body-secondary', textContent: t('lst.empty') })]));
  drawGroupFilter();
  updateOnlineButtons(); // new fields start disabled if we're offline
}

/*
 * listenToChanges() — saves what you change straight on the list:
 *   - VA / BO checkbox: saved at once; the list is redrawn, because ticking
 *     both moves the item to the bottom (and unticking one moves it back);
 *   - quantity: saved when you leave the field or press Enter (that's when
 *     the browser sends the "change" event). The list isn't redrawn: the
 *     order doesn't depend on the quantity, and the field keeps your text.
 * If saving fails: a red message, and the field goes back to the saved value.
 * One listener on the whole list catches the changes of every line.
 * Called once, when the page is ready.
 */
function listenToChanges() {
  itemList.addEventListener('change', async (e) => {
    // 1. Which field of which item? (data-field / data-id set by itemLine)
    const input = e.target;
    const field = input.dataset.field;
    if (!field) return;
    const id = Number(input.closest('.item').dataset.id);
    const before = items.get(id);

    // 2. The new value: true / false for a checkbox; for the quantity the
    //    typed text without spaces at the ends, or "1" when you empty it.
    const value = field === 'quantity' ? (input.value.trim() || DEFAULT_QTY) : input.checked;
    if (field === 'quantity') input.value = value; // an emptied field shows "1" again
    if (value === before[field]) return; // nothing really changed

    // 3. Show the change at once (a ticked box moves the item right away),
    //    then save it.
    items.set(id, { ...before, [field]: value });
    if (field !== 'quantity') drawList();
    try {
      items.set(id, await saveItem(id, { [field]: value }));
    } catch (error) {
      // 4. It didn't work. If the other person deleted the item meanwhile:
      //    say so and take it off the list.
      if (error?.code === 'gone') {
        showToast(t('lst.itemGone'), { danger: true });
        items.delete(id);
        drawList();
        return;
      }
      //    Otherwise say why, and put the old value back.
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
      items.set(id, before);
      if (field === 'quantity') input.value = before.quantity ?? DEFAULT_QTY;
      else drawList();
    }
  });
}

/*
 * drawGroupFilter() — shows the active group above the list, as
 * "✕ Frutta" in the group's colour, or hides it (and its row) when no group
 * is chosen. Tapping it clears the group filter (see listenToTaps).
 */
function drawGroupFilter() {
  const group = groups.get(groupFilter);
  groupChip.hidden = !group;
  groupChip.parentElement.hidden = !group;   // the whole row only while a group is chosen
  if (!group) return;
  groupChip.textContent = `✕ ${group.name}`;
  paintBadge(groupChip, group);
  groupChip.setAttribute('aria-label', t('lst.clearGroup'));
}

/*
 * toggleSearch(on) — shows the search field (and opens the keyboard), or
 * hides and empties it, so the whole list is back. The search icon's pill is
 * filled while the search is on.
 */
function toggleSearch(on) {
  searchRow.hidden = !on;
  searchButton.classList.toggle('active', on);
  searchButton.setAttribute('aria-pressed', String(on));
  searchField.value = '';
  searchText = '';
  drawList();
  if (on) {
    window.scrollTo({ top: 0 });   // the field is at the top of the list
    searchField.focus();
  }
}

/*
 * formCallbacks() — what the item form needs from this page: the groups
 * (for its group choice) and what to do after a save or a delete (update
 * the item in memory and redraw the list).
 */
function formCallbacks() {
  return {
    groups: [...groups.values()],   // already alphabetical (loadGroups)
    onSaved: (saved) => { items.set(saved.id, saved); drawList(); },
    onDeleted: (item) => { items.delete(item.id); drawList(); },
  };
}

/*
 * groupsChanged(newGroups) — called by the groups form after every saved
 * change, with all the groups in alphabetical order. Keeps them, and for a deleted
 * group does on the page what the database already did: its items lose
 * their group, and the group filter is cleared if it showed that group.
 * Then redraws the list (new badge names and colours).
 */
function groupsChanged(newGroups) {
  groups.clear();
  for (const group of newGroups) groups.set(group.id, group);
  for (const item of items.values()) {
    if (item.group_id !== null && !groups.has(item.group_id)) item.group_id = null;
  }
  if (!groups.has(groupFilter)) groupFilter = null;
  drawList();
}

/*
 * listenToTaps() — connects the taps on the page to what they do:
 *   - cart icon (bottom bar) → Tutti / VA / BO → change the house filter;
 *   - a group's band → show only that group;
 *   - an item's name → the item form; + → the item form, empty;
 *   - the "✕ group" chip → show all groups again;
 *   - groups icon (bottom bar) → the groups form;
 *   - search icon (top bar) → show / hide the search field.
 * Called once, when the page is ready.
 */
function listenToTaps() {
  // House filter: the radio buttons send a "change" event when one is chosen.
  for (const radio of document.querySelectorAll('input[name="house-filter"]')) {
    radio.addEventListener('change', () => {
      houseFilter = radio.value;
      // The cart icon's pill is filled while VA or BO is on.
      document.getElementById('btn-filter').classList.toggle('active', houseFilter !== 'all');
      drawList();
    });
  }

  // Taps on the list: one listener on the whole list catches taps on any
  // line ("closest" finds the group / name even if the tap landed inside it).
  //   - a group's band → show only that group (the "Nessun gruppo" band has
  //     no data-group, so tapping it does nothing);
  //   - an item's name → open the item form to change or delete it.
  itemList.addEventListener('click', (e) => {
    const badge = e.target.closest('[data-group]');
    if (badge) {
      groupFilter = Number(badge.dataset.group);
      drawList();
      window.scrollTo({ top: 0 });
      return;
    }
    if (e.target.closest('.item-name')) {
      const item = items.get(Number(e.target.closest('.item').dataset.id));
      openItemForm({ item, ...formCallbacks() });
    }
  });

  // + in the bottom bar: the item form, empty, to add an item.
  document.getElementById('btn-add-item').addEventListener('click', () => {
    openItemForm(formCallbacks());
  });

  // "✕ group" chip: back to all groups.
  groupChip.addEventListener('click', () => {
    groupFilter = null;
    drawList();
  });

  // Search icon in the top bar: on / off; ✕ next to the field: off.
  searchButton.addEventListener('click', () => toggleSearch(searchRow.hidden));
  document.getElementById('search-close').addEventListener('click', () => toggleSearch(false));
  // The list follows what you type, letter by letter.
  searchField.addEventListener('input', () => {
    searchText = plain(searchField.value.trim());
    drawList();
  });
  // Enter / the keyboard's search key: just close the keyboard ("blur").
  searchField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') searchField.blur();
  });

  // Groups icon in the bottom bar: the groups form.
  document.getElementById('btn-groups').addEventListener('click', () => {
    openGroupsForm({ groups: [...groups.values()], onChanged: groupsChanged });
  });
}

/*
 * start() — runs once when the page opens (see the list at the top).
 */
async function start() {
  // 1. Texts in the chosen language; the title is the app's name
  //    ("Spesa", from core/js/apps.js).
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.title = `${app.name[lang]} · 00`;
  document.getElementById('page-title').textContent = app.name[lang];

  // 2. The access check (moves to another page if you may not be here).
  const { apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on this app.
  renderMenu(APP_ID, apps);

  // 4. Load groups, items and who is logged in, all at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [groupRows, itemRows, me] = await withRetry(() =>
      Promise.all([loadGroups(), loadItems(), loadMyPerson()]));
    for (const group of groupRows) groups.set(group.id, group);
    for (const item of itemRows) items.set(item.id, item);
    // Nico gets his own main colours, and the phone's top strip takes the
    // top bar's colour, as in the calendar (core/js/ui.js, setPerson).
    setPerson(me);
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Draw the list, show it with the two bars instead of the loading circle
  //    (all at once, as in the calendar), listen to taps.
  drawList();
  document.getElementById('list-header').hidden = false;
  document.getElementById('list-bottom-bar').hidden = false;
  showView('view-ready');
  listenToTaps();
  listenToChanges();
}

start();
