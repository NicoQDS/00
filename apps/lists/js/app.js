/*
 * =============================================================================
 * apps/lists/js/app.js — the logic of the Liste page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/lists/index.html opens. It:
 *     1. checks you may use the app (login + access), builds the ☰ menu;
 *     2. loads the groups and the shopping-list items from the database;
 *     3. draws one line per item: not-finished items on top, items with
 *        BOTH VA and BO ticked at the bottom (greyed, struck through);
 *     4. handles the filters (Tutti / VA / BO, and the group filter you
 *        get by tapping a group badge);
 *     5. saves the quantity and the VA / BO ticks you change on the list;
 *     6. opens the item form (js/item-form.js): tap an item's name to
 *        change or delete it, + in the top bar to add one;
 *     7. opens the groups form (js/groups-form.js) from ⋮ → Gruppi.
 *   Which list is shown (Spesa, To do, Regali) comes from the address:
 *   the ☰ menu opens this page with "?list=shopping" / "todo" / "gifts"
 *   (core/js/apps.js, "pages"). Without it, Spesa is shown.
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
import { showView, renderMenu, el, withRetry, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadGroups, loadItems, loadMyPerson, saveItem } from './db.js';
import { openItemForm } from './item-form.js';
import { openGroupsForm } from './groups-form.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'lists';

// The list to show, read from the address ("?list=todo" → 'todo').
// URLSearchParams reads the part of the address after "?". An unknown or
// missing value shows the shopping list.
const LIST_IDS = ['shopping', 'todo', 'gifts'];
const requested = new URLSearchParams(location.search).get('list');
const LIST_ID = LIST_IDS.includes(requested) ? requested : 'shopping';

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
 * isDone(item) — true when BOTH VA and BO are ticked: the item then goes to
 * the bottom of the list, greyed out and struck through (docs/lists.md §3.3).
 */
function isDone(item) {
  return item.va && item.bo;
}

/*
 * byName(a, b) — the order inside each part of the list: alphabetical by
 * name, the Italian way ("localeCompare" knows that "è" sorts with "e",
 * and ignores capitals). Used by sort() below.
 */
function byName(a, b) {
  return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
}

/*
 * visibleItems() — the items to show, in the order to show them:
 *   1. keep only those matching the filters (house and group);
 *   2. not-finished items first, then finished ones (both ticked);
 *   3. alphabetical inside each of the two parts.
 */
function visibleItems() {
  const shown = [...items.values()].filter((item) =>
    (houseFilter === 'all' || !item[houseFilter]) &&      // VA / BO filter: only the NOT-ticked ones
    (groupFilter === null || item.group_id === groupFilter));
  const todo = shown.filter((item) => !isDone(item)).sort(byName);
  const done = shown.filter(isDone).sort(byName);
  return [...todo, ...done];
}

/*
 * paintBadge(badge, color) — gives a group badge its background colour and
 * the text colour that reads best on it: dark text (--color-text-on-badge,
 * #1F1F1F) on light colours, white text on dark ones (the "on-dark" class,
 * lists.css).
 * How: the "relative luminance" of the colour (0 = black, 1 = white, the
 * standard formula used for accessibility, WCAG) decides which of the two
 * text colours has more contrast with it.
 * Used by groupBadge() and drawGroupFilter().
 */
function paintBadge(badge, color) {
  // '#RRGGBB' → the three channels as 0–1, made "linear" (how bright they
  // really look), then weighted: green looks brightest, blue darkest.
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white vs with the dark text (#1F1F1F has luminance 0.0137).
  const withWhite = 1.05 / (luminance + 0.05);
  const withDark = (luminance + 0.05) / (0.0137 + 0.05);
  badge.style.backgroundColor = color;
  badge.classList.toggle('on-dark', withWhite > withDark);
}

/*
 * groupBadge(group) — the small coloured rectangle with the group's name.
 * Tapping it shows only that group's items (see listenToTaps: the button
 * carries the group id in data-group).
 */
function groupBadge(group) {
  const badge = el('button', { type: 'button', className: 'group-badge border-0', textContent: group.name,
    'data-group': String(group.id) });
  paintBadge(badge, group.color);
  return badge;
}

/*
 * itemLine(item) — builds the <li> of one item:
 *   (tapping the name opens the item form, see listenToTaps)
 *   VA · BO · name + emoji + group badge (description under it) · quantity
 * The quantity and the checkboxes are changed straight on the list (see
 * listenToChanges). "data-needs-online" disables them while offline
 * (updateOnlineButtons() in core/js/ui.js), so nothing is lost.
 */
function itemLine(item) {
  // 1. Name, then the emoji (if any), then the group badge (if any).
  const group = groups.get(item.group_id);
  const top = el('div', { className: 'item-top' }, [
    // The name is a button: tapping it opens the item form (listenToTaps).
    el('button', { type: 'button', className: 'item-name', textContent: item.name }),
    ...(item.emoji ? [el('span', { className: 'item-emoji', textContent: item.emoji })] : []),
    ...(group ? [groupBadge(group)] : []),
  ]);

  // 2. The middle block: first line + description (only if there is one).
  const main = el('div', { className: 'item-main' }, [
    top,
    ...(item.description ? [el('div', { className: 'item-desc', textContent: item.description })] : []),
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
  //    text, then the quantity. "is-done" greys it out (lists.css).
  return el('li', { className: `item${isDone(item) ? ' is-done' : ''}`, 'data-id': String(item.id) }, [
    check('va'), check('bo'), main, qty,
  ]);
}

/*
 * drawList() — (re)draws the whole shopping list with the current filters.
 * Called when the page opens and whenever a filter changes.
 * ~130 short lines: redrawing all of them is instant, so no cleverness needed.
 */
function drawList() {
  const shown = visibleItems();
  itemList.replaceChildren(...(shown.length > 0
    ? shown.map(itemLine)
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
 * drawGroupFilter() — shows the active group next to the Tutti / VA / BO
 * buttons, as "✕ Frutta" in the group's colour, or hides it when no group
 * is chosen. Tapping it clears the group filter (see listenToTaps).
 */
function drawGroupFilter() {
  const group = groups.get(groupFilter);
  groupChip.hidden = !group;
  if (!group) return;
  groupChip.textContent = `✕ ${group.name}`;
  paintBadge(groupChip, group.color);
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
 *   - Tutti / VA / BO → change the house filter;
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
  // 1. Texts in the chosen language; the title is the open list's name
  //    ("Spesa", from core/js/apps.js; lists.css writes it in capitals).
  //    Only that list's panel is shown.
  applyTranslations();
  const page = APPS.find((a) => a.id === APP_ID).pages.find((p) => p.id === LIST_ID);
  document.title = `${page.name[lang]} · 00`;
  document.getElementById('page-title').textContent = page.name[lang];
  document.getElementById(`list-${LIST_ID}`).hidden = false;
  document.getElementById('btn-add-item').hidden = LIST_ID !== 'shopping'; // + only on Spesa
  document.getElementById('more-menu').hidden = LIST_ID !== 'shopping';   // ⋮ too

  // 2. The access check (moves to another page if you may not be here).
  const { apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on the open list.
  renderMenu(APP_ID, apps, LIST_ID);

  // 4. Load groups, items and who is logged in, all at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    const [groupRows, itemRows, me] = await withRetry(() =>
      Promise.all([loadGroups(), loadItems(), loadMyPerson()]));
    for (const group of groupRows) groups.set(group.id, group);
    for (const item of itemRows) items.set(item.id, item);
    // Nico gets his own main colours, as in the calendar (core/css/base.css).
    if (me) document.documentElement.dataset.person = me;
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Draw the list, show it instead of the ghost lines, listen to taps.
  drawList();
  showView('view-ready');
  listenToTaps();
  listenToChanges();
}

start();
