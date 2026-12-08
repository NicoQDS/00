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

/*
 * check(result) — gives back the rows of a Supabase answer, or throws its
 * error. Used by every function below, so each one stays short.
 */
function check({ data, error }) {
  if (error) throw error;
  return data;
}

/*
 * loadGroups() — all the groups, in the order of the "sort" column.
 * Returns a list like: [{ id: 1, name: 'Frutta', color: '#FF9F80', sort: 5 }, …]
 * Called when the page opens.
 */
export async function loadGroups() {
  return check(await client.from('list_groups').select('id, name, color, sort').order('sort'));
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
  return check(
    await client.from('list_items').select('id, name, description, emoji, quantity, va, bo, group_id'),
  );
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
 *                  { quantity: '2 kg' } (null = empty).
 * Called when you tick VA / BO or type a quantity on the list.
 */
export async function saveItem(id, fields) {
  return check(
    await client.from('list_items').update(fields).eq('id', id)
      .select('id, name, description, emoji, quantity, va, bo, group_id').single(),
  );
}
