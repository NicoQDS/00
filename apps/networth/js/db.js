/*
 * =============================================================================
 * apps/networth/js/db.js — everything Patrimonio reads from / saves to Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job. The rest of the app never talks to
 *   the database directly, only through these functions. The tables are in
 *   supabase/networth.sql.
 *
 * WHO USES IT
 *   apps/networth/js/app.js.
 *
 * HOW A CALL WORKS
 *   client.from('table').select(...) builds a request; "await" waits for the
 *   answer, which is { data, error }. check() below returns the data or
 *   throws the error, so the caller can show a message.
 * =============================================================================
 */

import { client } from '../../../core/js/supabase.js';

// The saved-month columns the app reads.
const MONTH_COLUMNS = 'month, net_worth, items';

/*
 * check(result) — gives back the rows of a Supabase answer, or throws its
 * error. Used by every function below, so each one stays short.
 */
function check({ data, error }) {
  if (error) throw error;
  return data;
}

/*
 * toMonth(row) — a saved month as the database sent it, with net_worth made
 * sure to be a real number ("numeric" columns may arrive as text, e.g. "0.50").
 */
function toMonth(row) {
  return { ...row, net_worth: Number(row.net_worth) };
}

/*
 * loadItemData() — what the database knows about the items of js/items.js:
 * today's amount and the note behind the "i" (null = none), as
 * { home: { amount: 1234.56, note: null }, … }. In the table nw_items, "name"
 * holds the item's key. The notes are changed only in Supabase, never here.
 * Called when the page opens.
 */
export async function loadItemData() {
  const rows = check(await client.from('nw_items').select('name, amount, note').order('id'));
  return Object.fromEntries(rows.map((row) => [row.name, { amount: Number(row.amount), note: row.note }]));
}

/*
 * loadMonths() — all the saved months, oldest first, for the chart.
 * Returns a list like:
 *   [{ month: '2026-11-01', net_worth: 123456.78, items: { home: 1234.56, … } }, …]
 * "items" = what each line counted that month; {} if only the total is known.
 * Called when the page opens.
 */
export async function loadMonths() {
  const rows = check(await client.from('nw_months').select(MONTH_COLUMNS).order('month'));
  return rows.map(toMonth);
}

/*
 * saveAmount(item, amount) — saves today's amount of one item. The first
 * time its row is not in the table yet, so it's added.
 * Inputs: item   — an item of js/items.js;
 *         amount — the new amount, e.g. 1234.56.
 * Called by the item form (js/item-form.js).
 */
export async function saveAmount(item, amount) {
  const rows = check(await client.from('nw_items').update({ amount }).eq('name', item.key).select('id'));
  if (rows.length > 0) return;
  // The table also wants a category and a share; the app reads them from items.js.
  check(await client.from('nw_items')
    .insert({ name: item.key, category: item.category, share: item.share, amount }));
}

/*
 * loadMyPerson() — who is logged in: 'nico' or 'cri' (from their name in
 * the members table), or null. Only used to give Nico his own main colours
 * (the same as in the other apps, core/css/base.css).
 * (Same function as in apps/lists/js/db.js.)
 */
export async function loadMyPerson() {
  const { name } = check(await client.from('members').select('name').single());
  const person = name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}
