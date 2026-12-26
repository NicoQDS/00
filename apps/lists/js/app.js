/*
 * =============================================================================
 * apps/lists/js/app.js — the logic of the Liste page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/lists/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the groups and the shopping-list items from the database;
 *     3. draws one line per item, by group then by name; items with BOTH
 *        VA and BO ticked are struck through;
 *     4. handles the filters (Tutti / VA / BO, and the group filter you
 *        get by tapping a group badge);
 *     5. saves the quantity and the VA / BO ticks you change on the list;
 *     6. opens the item form (js/item-form.js): tap an item's name to
 *        change or delete it, + in the top bar to add one;
 *     7. opens the groups form (js/groups-form.js) from ⋮ → Gruppi.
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
//   groupFilter — a group id (only that group's items), or null for all.
let houseFilter = 'all';
let groupFilter = null;

// The quantity shown when an item has none saved, and saved when you empty
// the field (docs/lists.md §3.2).
const DEFAULT_QTY = '1';

// Elements of the page we use often.
const itemList = document.getElementById('item-list');
const groupChip = document.getElementById('group-filter');

/*
 * isDone(item) — true when BOTH VA and BO are ticked: the emoji, name and
 * description are then struck through (docs/lists.md §3.3).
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
 * visibleItems() — the items to show, in the order to show them:
 *   1. keep only those matching the filters (house and group);
 *   2. sort them by group, then by name (byGroupThenName), with every
 *      filter. Finished items (both ticked) stay in their place, only
 *      greyed out.
 */
function visibleItems() {
  return [...items.values()].filter((item) =>
    (houseFilter === 'all' || !item[houseFilter]) &&      // VA / BO filter: only the NOT-ticked ones
    (groupFilter === null || item.group_id === groupFilter))
    .sort(byGroupThenName);
}

/*
 * groupBadge(group) — the small coloured rectangle with the first 4 letters
 * of the group's name (e.g. "FRUT" for Frutta, in capitals via lists.css);
 * the full name is in its tooltip and for screen readers.
 * Tapping it shows only that group's items (see listenToTaps: the button
 * carries the group id in data-group).
 */
function groupBadge(group) {
  const badge = el('button', { type: 'button', className: 'group-badge border-0',
    textContent: Array.from(group.name).slice(0, 4).join(''), // Array.from: an accented letter counts as one
    title: group.name, 'aria-label': group.name, 'data-group': String(group.id) });
  paintBadge(badge, group);
  return badge;
}

/*
 * itemLine(item) — builds the <li> of one item:
 *   (tapping the name opens the item form, see listenToTaps)
 *   VA · BO · emoji + name + description · quantity · group badge
 * The quantity and the checkboxes are changed straight on the list (see
 * listenToChanges). "data-needs-online" disables them while offline
 * (updateOnlineButtons() in core/js/ui.js), so nothing is lost.
 */
function itemLine(item) {
  // 1. Emoji (⚪ for an old item saved without one), then the name. The
  //    group badge goes after the quantity (step 5).
  const group = groups.get(item.group_id);
  const top = el('div', { className: 'item-top' }, [
    // The name is a button: tapping it opens the item form (listenToTaps).
    el('span', { className: 'item-emoji', textContent: item.emoji || '⚪' }),
    el('button', { type: 'button', className: 'item-name', textContent: item.name }),
    // The description (if any), on the same line, small and grey.
    ...(item.description ? [el('span', { className: 'item-desc', textContent: item.description })] : []),
  ]);

  // 2. The middle block: the line above (it takes all the free space).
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

  // 5. Put it all together: the VA and BO checkboxes on the left, then the
  //    text, the quantity, and the group badge at the right end. No group →
  //    an invisible empty badge, so every quantity field stays lined up.
  //    "is-done" strikes the emoji, name and description through (lists.css).
  return el('li', { className: `item${isDone(item) ? ' is-done' : ''}`, 'data-id': String(item.id) }, [
    check('va'), check('bo'), main, qty,
    group ? groupBadge(group) : el('span', { className: 'group-badge no-group', 'aria-hidden': 'true' }),
  ]);
}

/*
 * drawList() — (re)draws the whole shopping list with the current filters.
 * Called when the page opens and whenever a filter changes.
 * ~130 short lines: redrawing all of them is instant, so no cleverness needed.
 */
function drawList() {
  const shown = visibleItems();
  const lines = shown.map(itemLine);
  // A grey line between two groups: the first item whose group differs from
  // the item above gets "group-start" (lists.css draws the line on top of it).
  // The very first item (i = 0) gets none: nothing above it to separate from.
  for (let i = 1; i < shown.length; i++) {
    if (shown[i].group_id !== shown[i - 1].group_id) lines[i].classList.add('group-start');
  }
  itemList.replaceChildren(...(lines.length > 0
    ? lines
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
 *   - filter icon (bottom bar) → Tutti / VA / BO → change the house filter;
 *   - a group badge on an item → show only that group;
 *   - an item's name → the item form; + → the item form, empty;
 *   - the "✕ group" chip → show all groups again;
 *   - ⋮ → Gruppi → the groups form.
 * Called once, when the page is ready.
 */
function listenToTaps() {
  // House filter: the radio buttons send a "change" event when one is chosen.
  for (const radio of document.querySelectorAll('input[name="house-filter"]')) {
    radio.addEventListener('change', () => {
      houseFilter = radio.value;
      // The filter icon's pill is filled while VA or BO is on.
      document.getElementById('btn-filter').classList.toggle('active', houseFilter !== 'all');
      drawList();
    });
  }

  // Taps on the list: one listener on the whole list catches taps on any
  // line ("closest" finds the badge / name even if the tap landed inside it).
  //   - a group badge → show only that group;
  //   - an item's name → open the item form to change or delete it.
  itemList.addEventListener('click', (e) => {
    const badge = e.target.closest('.group-badge');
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

  // + in the top bar: the item form, empty, to add an item.
  document.getElementById('btn-add-item').addEventListener('click', () => {
    openItemForm(formCallbacks());
  });

  // "✕ group" chip: back to all groups.
  groupChip.addEventListener('click', () => {
    groupFilter = null;
    drawList();
  });

  // ⋮ → Gruppi: the groups form.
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
