/*
 * =============================================================================
 * apps/networth/js/db.js — everything Patrimonio reads from / saves to Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job. The rest of the app never talks to
 *   the database directly, only through these functions. The tables are in
 *   supabase/networth.sql. The database lets you read
 *   both people's rows, but change only your own.
 *
 * WHO USES IT
 *   apps/networth/js/app.js and entry-form.js.
 *
 * HOW A CALL WORKS
 *   client.from('table').select(...) builds a request; "await" waits for the
 *   answer, which is { data, error }. check() below returns the data or
 *   throws the error, so the caller can show a message.
 * =============================================================================
 */

import { client } from '../../../core/js/supabase.js';
import { lang } from '../../../core/js/i18n.js';

// The columns of a saved value that the app reads.
const ENTRY_COLUMNS = 'user_id, day, account_id, amount, percent, rate';

// Supabase sends at most 1000 rows per request, so the entries are read in pages.
const PAGE = 1000;

/*
 * check(result) — gives back the rows of a Supabase answer, or throws its
 * error. Used by every function below, so each one stays short.
 */
function check({ data, error }) {
  if (error) throw error;
  return data;
}

/*
 * toEntry(row) — a saved value as the database sent it, with its numbers made
 * sure to be real numbers ("numeric" columns may arrive as text, e.g. "0.50").
 */
function toEntry(row) {
  return {
    ...row,
    amount: Number(row.amount),
    percent: Number(row.percent),
    rate: row.rate === null ? null : Number(row.rate),
  };
}

/*
 * loadAccounts() — both people's lists of accounts, in the form's order:
 *   [{ id, user_id (whose it is), name, description, category, is_debt, rate_spread }, …].
 * name = in the app's language, when it has an Italian one (name_it).
 * rate_spread = what is added to the TUR (0.15), or null for no rate.
 * The list is changed only in Supabase. Called when the page opens.
 */
export async function loadAccounts() {
  const rows = check(await client.from('nw_accounts')
    .select('id, user_id, name, name_it, description, category, is_debt, rate_spread').order('sort').order('id'));
  return rows.map(({ name_it: italian, ...row }) => ({
    ...row,
    name: (lang === 'it' && italian) || row.name,
    rate_spread: row.rate_spread === null ? null : Number(row.rate_spread),
  }));
}

/*
 * loadEntries() — every value both people ever saved, oldest first:
 *   [{ user_id: '3f2a…', day: '2026-12-29', account_id: 1, amount: 1234.56, percent: 50, rate: null }, …].
 * Asks for one page after the other until one isn't full.
 * Called when the page opens.
 */
export async function loadEntries() {
  const entries = [];
  for (;;) {
    const rows = check(await client.from('nw_entries').select(ENTRY_COLUMNS)
      .order('day').order('account_id').range(entries.length, entries.length + PAGE - 1));
    entries.push(...rows.map(toEntry));
    if (rows.length < PAGE) return entries;
  }
}

/*
 * saveEntries(rows) — saves one day's values, all in one request, so either all
 * of them are saved or none. A value already saved for the same account and
 * day is replaced ("upsert" = update or insert).
 * Input: [{ day, account_id, amount, percent, rate }, …].
 * Called when you tap Save in the form.
 */
export async function saveEntries(rows) {
  check(await client.from('nw_entries').upsert(rows, { onConflict: 'account_id,day' }));
}

/*
 * deleteDay(day) — deletes all of the logged-in person's values of one day
 * ('2026-12-29'), for good. The database's rules make sure that only your own
 * rows can go. Called when you confirm "Yes, delete" in the form.
 */
export async function deleteDay(day) {
  check(await client.from('nw_entries').delete().eq('day', day));
}

/*
 * loadMyPerson() — who is logged in: 'nico' or 'cri' (from their name in
 * the members table), or null. Used for the names shown and to give Nico his own
 * main colours (the same as in the other apps, core/css/base.css).
 * (Same function as in apps/lists/js/db.js.)
 */
export async function loadMyPerson() {
  const { name } = check(await client.from('members').select('name').single());
  const person = name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}
