/*
 * =============================================================================
 * apps/weight/js/db.js — everything Peso reads from / saves to Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job. The rest of the app never talks to
 *   the database directly, only through these functions. The tables are in
 *   supabase/weight.sql. The database lets you read both people's rows, but
 *   change only your own.
 *
 * WHO USES IT
 *   apps/weight/js/app.js, entry-form.js and goal-form.js.
 *
 * HOW A CALL WORKS
 *   client.from('table').select(...) builds a request; "await" waits for the
 *   answer, which is { data, error }. check() below returns the data or
 *   throws the error, so the caller can show a message.
 * =============================================================================
 */

import { client } from '../../../core/js/supabase.js';

// Supabase sends at most 1000 rows per request, so the weights are read in pages.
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
 * toNumber(value) — a database number as a real number ("numeric" columns may
 * arrive as text, e.g. "72.4"); null stays null.
 */
function toNumber(value) {
  return value === null ? null : Number(value);
}

/*
 * loadEntries() — every weight both people ever saved, oldest first:
 *   [{ user_id: '3f2a…', day: '2026-12-29', kg: 72.4 }, …].
 * Asks for one page after the other until one isn't full.
 * Called when the page opens.
 */
export async function loadEntries() {
  const entries = [];
  for (;;) {
    const rows = check(await client.from('wt_entries').select('user_id, day, kg')
      .order('day').order('user_id').range(entries.length, entries.length + PAGE - 1));
    entries.push(...rows.map((row) => ({ ...row, kg: Number(row.kg) })));
    if (rows.length < PAGE) return entries;
  }
}

/*
 * loadProfiles() — the goal and the height of both people:
 *   [{ user_id, goal_kg: 70, height_cm: 178 }, …] (null = not set).
 * Someone who never saved them has no row. Called when the page opens.
 */
export async function loadProfiles() {
  const rows = check(await client.from('wt_profiles').select('user_id, goal_kg, height_cm'));
  return rows.map((row) => ({ ...row, goal_kg: toNumber(row.goal_kg), height_cm: toNumber(row.height_cm) }));
}

/*
 * saveEntry(entry) — saves one day's weight: { day, kg }. If that day already has
 * one, it's replaced ("upsert" = update or insert). Whose it is (user_id) is
 * filled in by the database. Called when you tap Save in the weight form.
 */
export async function saveEntry(entry) {
  check(await client.from('wt_entries').upsert(entry, { onConflict: 'user_id,day' }));
}

/*
 * deleteDay(day) — deletes the logged-in person's weight of one day
 * ('2026-12-29'), for good. The database's rules make sure that only your own
 * row can go. Called when you confirm "Yes, delete" in the form.
 */
export async function deleteDay(day) {
  check(await client.from('wt_entries').delete().eq('day', day));
}

/*
 * saveProfile(profile) — saves your goal and height: { goal_kg, height_cm }, null =
 * not set. Called when you tap Save in the goal form.
 */
export async function saveProfile(profile) {
  check(await client.from('wt_profiles').upsert(profile, { onConflict: 'user_id' }));
}

/*
 * loadMyPerson() — who is logged in: 'nico' or 'cri' (from their name in
 * the members table), or null. Used for the names shown and for the main colours.
 * (Same function as in apps/networth/js/db.js.)
 */
export async function loadMyPerson() {
  const { name } = check(await client.from('members').select('name').single());
  const person = name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}
