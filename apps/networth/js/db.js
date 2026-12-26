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

// The snapshot-line columns the app reads.
const ITEM_COLUMNS = 'id, category, name, amount, share, note, as_of, sort';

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
 * toItem(row) — a line as the database sent it, with amount and share made
 * sure to be real numbers ("numeric" columns may arrive as text, e.g. "0.50").
 * Used by every function below that gives lines back.
 */
function toItem(row) {
  return { ...row, amount: Number(row.amount), share: Number(row.share) };
}

/*
 * toMonth(row) — a saved month as the database sent it, with net_worth made
 * sure to be a real number (see toItem).
 */
function toMonth(row) {
  return { ...row, net_worth: Number(row.net_worth) };
}

/*
 * loadItems() — all the snapshot lines, by "sort" then by id (the order
 * inside each category; app.js groups them by category).
 * Returns a list like:
 *   [{ id: 1, category: 'banche', name: 'Conto', amount: 1234.56, share: 1,
 *      note: null, as_of: '2026-12-01', sort: 0 }, …]
 * Called when the page opens.
 */
export async function loadItems() {
  const rows = check(await client.from('nw_items').select(ITEM_COLUMNS)
    .order('sort').order('id'));
  return rows.map(toItem);
}

/*
 * loadMonths() — all the saved months, oldest first, for the chart
 * and the "Storico" card.
 * Returns a list like:
 *   [{ month: '2026-11-01', net_worth: 123456.78, items: { 'Conto': 1234.56, … } }, …]
 * "items" = what each line counted that month; {} if only the total is known.
 * Called when the page opens.
 */
export async function loadMonths() {
  const rows = check(await client.from('nw_months').select(MONTH_COLUMNS).order('month'));
  return rows.map(toMonth);
}

/*
 * saveMonth(row) — saves one month: adds it, or REPLACES it if that month is
 * already saved ("upsert" = update or insert, matched on the month).
 * row: { month: '2026-12-01', net_worth: 123456.78, items: { name: value, … } }.
 * Gives back { month, net_worth, items } as saved.
 * Called by "⋮ → Salva mese" (js/app.js); app.js asks before replacing.
 */
export async function saveMonth(row) {
  const saved = check(await client.from('nw_months').upsert(row, { onConflict: 'month' })
    .select(MONTH_COLUMNS).single());
  return toMonth(saved);
}

/*
 * updateMonthValue(month, netWorth) — corrects the net worth of one saved
 * month (its line values in "items" are kept) and gives back
 * { month, net_worth, items } as saved. If the other person deleted the month
 * meanwhile, it throws an error with code 'gone'.
 * Called by the month form (js/month-form.js).
 */
export async function updateMonthValue(month, netWorth) {
  const rows = check(await client.from('nw_months').update({ net_worth: netWorth })
    .eq('month', month).select(MONTH_COLUMNS));
  if (rows.length === 0) throw Object.assign(new Error('month gone'), { code: 'gone' });
  return toMonth(rows[0]);
}

/*
 * deleteMonth(month) — deletes one saved month. Already gone = not an error.
 * Called by the month form after "Yes, delete".
 */
export async function deleteMonth(month) {
  check(await client.from('nw_months').delete().eq('month', month));
}

/*
 * saveItem(id, fields) — changes some fields of one line and gives back the
 * line as the database now has it (with the new "as_of" date if the amount
 * changed: the database sets it, supabase/networth.sql part 3).
 * Inputs: id     — the line's id;
 *         fields — e.g. { name, category, amount, share, note }.
 * If the other person deleted the line meanwhile, nothing is changed: then
 * it throws an error with code 'gone' ("This line no longer exists").
 * Called by the item form (js/item-form.js).
 */
export async function saveItem(id, fields) {
  const rows = check(await client.from('nw_items').update(fields).eq('id', id).select(ITEM_COLUMNS));
  if (rows.length === 0) throw Object.assign(new Error('item gone'), { code: 'gone' });
  return toItem(rows[0]);
}

/*
 * createItem(fields) — adds a new line and gives it back as saved (with its
 * new id; "as_of" is today, the database's default).
 * fields: { name, category, amount, share, note, sort }.
 * Called by the item form when you tap + then Save.
 */
export async function createItem(fields) {
  return toItem(check(await client.from('nw_items').insert(fields).select(ITEM_COLUMNS).single()));
}

/*
 * deleteItem(id) — deletes one line. Deleting a line that is already gone
 * is not an error (there is simply nothing left to delete).
 * Called by the item form after "Yes, delete".
 */
export async function deleteItem(id) {
  check(await client.from('nw_items').delete().eq('id', id));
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
