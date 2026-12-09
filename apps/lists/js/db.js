/*
 * =============================================================================
 * apps/lists/js/db.js — everything the Liste app reads from / saves to Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job (load the items, load the groups,
 *   ...). The rest of the app never talks to the database directly, only
 *   through these functions. The tables are in supabase/lists.sql.
 *
 * WHO USES IT
 *   apps/lists/js/app.js.
 *
 * HOW A CALL WORKS
 *   client.from('table').select(...) builds a request; "await" waits for the
 *   answer, which is { data, error }. check() below returns the data or
 *   throws the error, so the caller can show a message.
 * =============================================================================
 */

import { client } from '../../../core/js/supabase.js';

// The item and group columns the app reads, in every request below.
const ITEM_COLUMNS = 'id, name, description, emoji, quantity, va, bo, group_id';
const GROUP_COLUMNS = 'id, name, color, text_dark';

/*
 * check(result) — gives back the rows of a Supabase answer, or throws its
 * error. Used by every function below, so each one stays short.
 */
function check({ data, error }) {
  if (error) throw error;
  return data;
}

/*
 * byGroupName(a, b) — alphabetical order of the groups, the Italian way
 * (like the items in app.js: "è" sorts with "e", capitals ignored).
 * Used by loadGroups() and by the groups form after a change.
 */
export function byGroupName(a, b) {
  return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
}

/*
 * loadGroups() — all the groups, in alphabetical order.
 * Returns a list like: [{ id: 1, name: 'Bevande', color: '#D9B38C' }, …]
 * (The table also has a "sort" column, no longer used: groups are always
 * alphabetical.)
 * Called when the page opens, and by the groups form after a failed save.
 */
export async function loadGroups() {
  return check(await client.from('list_groups').select(GROUP_COLUMNS)).sort(byGroupName);
}

/*
 * loadItems() — all the shopping-list items (the order is decided by
 * app.js when it draws them).
 * Returns a list like:
 *   [{ id: 1, name: 'Miele', description: null, emoji: '🍯', quantity: null,
 *      va: false, bo: false, group_id: 2 }, …]
 * Called when the page opens.
 */
export async function loadItems() {
  return check(await client.from('list_items').select(ITEM_COLUMNS));
}

/*
 * loadMyPerson() — who is logged in: 'nico' or 'cri' (from their name in
 * the members table), or null. Only used to give Nico his own main colours
 * (the same as in the calendar, core/css/base.css).
 */
export async function loadMyPerson() {
  const { name } = check(await client.from('members').select('name').single());
  const person = name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}

/*
 * saveItem(id, fields) — changes some fields of one item and gives back the
 * item as the database now has it.
 * Inputs: id     — the item's id;
 *         fields — only the fields to change, e.g. { va: true } or
 *                  { quantity: '2 kg' } or { name: 'Miele', … } (null = empty).
 * If the other person deleted the item meanwhile, nothing is changed: then
 * it throws an error with code 'gone' ("This item no longer exists").
 * Called when you tick VA / BO or type a quantity on the list, and by the
 * item form (js/item-form.js).
 */
export async function saveItem(id, fields) {
  const rows = check(await client.from('list_items').update(fields).eq('id', id).select(ITEM_COLUMNS));
  if (rows.length === 0) throw Object.assign(new Error('item gone'), { code: 'gone' });
  return rows[0];
}

/*
 * createItem(fields) — adds a new item and gives it back as saved (with its
 * new id). fields: { name, description, emoji, group_id, quantity }; VA and
 * BO start unticked (the database's default).
 * Called by the item form when you tap + then Save.
 */
export async function createItem(fields) {
  return check(await client.from('list_items').insert(fields).select(ITEM_COLUMNS).single());
}

/*
 * deleteItem(id) — deletes one item. Deleting an item that is already gone
 * is not an error (there is simply nothing left to delete).
 * Called by the item form after "Yes, delete".
 */
export async function deleteItem(id) {
  check(await client.from('list_items').delete().eq('id', id));
}

/*
 * createGroup(fields) — adds a new group and gives it back as saved (with
 * its new id). fields: { name, color }.
 * If the name is already taken, the database refuses it with code '23505'
 * (the "unique" rule in supabase/lists.sql).
 * Called by the groups form (js/groups-form.js) when you tap "Add".
 */
export async function createGroup(fields) {
  return check(await client.from('list_groups').insert(fields).select(GROUP_COLUMNS).single());
}

/*
 * saveGroup(id, fields) — changes some fields of one group, e.g.
 * { name: 'Frutta' } or { color: '#FF9F80' }, and gives back
 * the group as saved. Like saveItem: if the other person deleted the group
 * meanwhile, it throws an error with code 'gone'.
 * Called by the groups form.
 */
export async function saveGroup(id, fields) {
  const rows = check(await client.from('list_groups').update(fields).eq('id', id).select(GROUP_COLUMNS));
  if (rows.length === 0) throw Object.assign(new Error('group gone'), { code: 'gone' });
  return rows[0];
}

/*
 * deleteGroup(id) — deletes one group. Its items are NOT deleted: the
 * database empties their group ("on delete set null" in supabase/lists.sql).
 * Called by the groups form after "Yes, delete".
 */
export async function deleteGroup(id) {
  check(await client.from('list_groups').delete().eq('id', id));
}
