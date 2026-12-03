/*
 * =============================================================================
 * apps/calendar/js/db.js — the calendar's conversations with the database
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Every read and write of calendar data in Supabase goes through here
 *   (docs/calendar.md §5). The rest of the calendar never talks to the
 *   database directly, so if something about the tables changes, this is the
 *   only file to update.
 *   So far: the places (cal_places), the night place of each day (cal_days),
 *   and the events (cal_events).
 *   Settings and backups are added in later steps.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js. It uses the Supabase connection ("client") made
 *   once in core/js/supabase.js.
 *
 * HOW SUPABASE CALLS READ
 *   client.from('cal_days')           → "in the table cal_days…"
 *     .select('date, place_id')       → "…give me these columns…"
 *     .gte('date', from)              → "…where date ≥ from (greater or equal)…"
 *     .lte('date', to)                → "…and date ≤ to (less or equal)."
 *   Every call is "await"-ed: it travels to the database and back, which takes
 *   a moment, and "await" waits for the answer before going on.
 *   The answer is { data, error }: data = the rows, error = what went wrong
 *   (or null). On an error we "throw" it, so the caller can show a message
 *   (or, for loading, retry while there's no connection: withRetry() in
 *   core/js/ui.js).
 *
 * WHO MAY READ AND WRITE
 *   The database itself checks it: every cal_ table has a Row Level Security
 *   rule allowing only people with calendar access (supabase/calendar.sql).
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
 * loadPlaces() — all the places (ca, bo, afk, -, …), in the
 * order chosen in Settings (the "sort" column).
 * Returns a list like:
 *   [{ id: 1, name: 'ca', color: '#7FD3F7', is_vacation: false, sort: 1 }, …]
 * Called when the calendar opens and when it refreshes.
 */
export async function loadPlaces() {
  return check(
    await client.from('cal_places').select('id, name, color, is_vacation, sort').order('sort'),
  );
}

/*
 * savePlace(fields, id) — saves a place (⚙️ Settings, docs/calendar.md §3.2)
 * and gives back the saved row.
 *   id empty → a NEW place; id given → that place is changed.
 * fields = { name, color, is_vacation } (and "sort" for a new place).
 * A name that another place already has is refused by the database (the
 * "unique" rule in supabase/calendar.sql): error code '23505'.
 */
export async function savePlace(fields, id) {
  const query = id
    ? client.from('cal_places').update(fields).eq('id', id)
    : client.from('cal_places').insert(fields);
  return check(await query.select('id, name, color, is_vacation, sort').single());
}

/*
 * savePlaceSort(id, sort) — gives a place a new position in the list
 * (smaller = higher up). Used by ↑ ↓ in Settings.
 */
export async function savePlaceSort(id, sort) {
  check(await client.from('cal_places').update({ sort }).eq('id', id));
}

/*
 * countPlaceDays(id) — on how many days that place is used.
 * { count: 'exact', head: true } = "just count the rows, don't send them".
 */
export async function countPlaceDays(id) {
  const { count, error } = await client
    .from('cal_days').select('date', { count: 'exact', head: true }).eq('place_id', id);
  if (error) throw error;
  return count;
}

/*
 * replacePlace(oldId, newId) — every day with place "oldId" gets "newId"
 * instead. Done before deleting a place that is still used (the database
 * refuses to delete a place some day still points to).
 */
export async function replacePlace(oldId, newId) {
  check(await client.from('cal_days').update({ place_id: newId }).eq('place_id', oldId));
}

/*
 * deletePlace(id) — deletes a place for good (only possible when no day
 * uses it any more).
 */
export async function deletePlace(id) {
  check(await client.from('cal_places').delete().eq('id', id));
}

// ===========================================================================
// BACKUP & RESTORE (docs/calendar.md §3.7)
// ===========================================================================

// Supabase sends at most 1000 rows per answer, so long tables are read in
// pages of this size.
const PAGE_SIZE = 1000;

/*
 * loadAll(table, columns, key) — EVERY row of a table, however many.
 * It asks for rows 0–999, then 1000–1999, … (".range(from, to)"), sorted by
 * "key" so no row is skipped or read twice, until a page comes back
 * incomplete (= that was the last one).
 * "key" may be several columns ("date, person") when one alone isn't unique.
 */
async function loadAll(table, columns, key) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = client.from(table).select(columns);
    for (const column of key.split(',')) query = query.order(column.trim());
    const page = check(await query.range(from, from + PAGE_SIZE - 1));
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/*
 * loadBackupData() — all the calendar's data, for a backup file:
 * { places, days, events, work }, with exactly the columns the restore function
 * (cal_restore_backup in supabase/calendar.sql) expects.
 */
export async function loadBackupData() {
  const [places, days, events, work] = await Promise.all([
    loadAll('cal_places', 'id, name, color, is_vacation, sort', 'id'),
    loadAll('cal_days', 'date, place_id, updated_by, updated_at', 'date'),
    loadAll('cal_events', 'id, date, end_date, yearly, time, emoji, title, owner, maybe, created_by, updated_at', 'id'),
    // (the key is two columns, so it's sorted by both: "date, person")
    loadAll('cal_work', 'date, person, mode, updated_at', 'date, person'),
  ]);
  return { places, days, events, work };
}

/*
 * restoreBackup(payload) — REPLACES all calendar data with the backup's.
 * "rpc" = call a function that lives in the database: cal_restore_backup
 * does everything in one transaction, so it either fully works or changes
 * nothing (supabase/calendar.sql, part 6).
 */
export async function restoreBackup(payload) {
  check(await client.rpc('cal_restore_backup', { payload }));
}

/*
 * loadDays(from, to) — the night place of every day from "from" to "to"
 * (both "YYYY-MM-DD", both included).
 * Only days with a place have a row in the database (docs/calendar.md §5),
 * so days without one are simply missing from the answer.
 * Returns a list like:
 *   [{ date: '2026-12-05', place_id: 3 }, …]
 * Called for the days on screen when the calendar opens, when more days are
 * added while scrolling, and when it refreshes.
 */
export async function loadDays(from, to) {
  return check(
    await client
      .from('cal_days')
      .select('date, place_id')
      .gte('date', from)
      .lte('date', to),
  );
}

/*
 * saveDayPlace(date, placeId) — sets where we sleep on that day.
 *   placeId = the id of a place → that place;
 *   placeId = null              → no place ("nessuno").
 * Called when you tap a place in the day sheet.
 *
 * Setting a place uses "upsert" = "update the day's row if it exists,
 * otherwise insert a new one".
 * Clearing a place deletes the day's row: the database only keeps a row
 * for days that have a place (a rule in supabase/calendar.sql).
 */
export async function saveDayPlace(date, placeId) {
  if (placeId !== null) {
    check(await client.from('cal_days').upsert({ date, place_id: placeId }, { onConflict: 'date' }));
    return;
  }
  check(await client.from('cal_days').delete().eq('date', date));
}

// ===========================================================================
// WORKING FROM HOME / AT THE OFFICE (cal_work, docs/calendar.md §3.9)
// ===========================================================================

/*
 * loadMyPerson() — who is logged in, as the calendar knows them: 'nico' or
 * 'cri' (from their name in the members table, see supabase/00-core.sql;
 * the security rules only return your OWN row there). null when the name is
 * neither (then you can't set a home / office status).
 * Called once when the calendar opens.
 */
export async function loadMyPerson() {
  const { name } = check(await client.from('members').select('name').single());
  const person = name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}

/*
 * loadWork(from, to) — every home / office status from "from" to "to"
 * (both "YYYY-MM-DD", both included). Days (and people) without a status
 * have no row, so they're simply missing from the answer.
 * Returns a list like:
 *   [{ date: '2026-12-05', person: 'nico', mode: 'home' }, …]
 */
export async function loadWork(from, to) {
  return check(
    await client
      .from('cal_work')
      .select('date, person, mode')
      .gte('date', from)
      .lte('date', to),
  );
}

/*
 * saveWork(date, person, mode) — sets where that person works that day.
 *   mode = 'home' or 'office' → saved ("upsert": change the row if it exists,
 *          otherwise add it; a row is one day + one person);
 *   mode = null               → no status: the row is deleted.
 * Called when you tap a choice in the day sheet.
 */
export async function saveWork(date, person, mode) {
  if (mode !== null) {
    check(await client.from('cal_work').upsert({ date, person, mode }, { onConflict: 'date,person' }));
    return;
  }
  check(await client.from('cal_work').delete().eq('date', date).eq('person', person));
}

// ===========================================================================
// EVENTS (cal_events, docs/calendar.md §3.4)
// ===========================================================================

// The columns of an event that the app uses (all of them except the
// automatic "who created it" and "when it last changed").
const EVENT_COLUMNS = 'id, date, end_date, yearly, time, emoji, title, owner, maybe';

/*
 * loadEvents(from, to) — every normal (not yearly) event that touches the
 * period "from"–"to", i.e. that starts before its end and ends after its
 * start (docs/calendar.md §5):
 *     date <= to   AND   (end_date, or date if there's no end_date) >= from
 * The second part is written with .or(...): "end_date ≥ from, OR (there is
 * no end_date AND date ≥ from)".
 * Returns a list like:
 *   [{ id: 7, date: '2026-12-05', end_date: null, yearly: false,
 *      time: '20:30:00', emoji: '🍽️', title: 'Cena', owner: 'both' }, …]
 * (title may be null: an event can be just an emoji)
 * Ordered by id = the order they were created (for events without a time).
 */
export async function loadEvents(from, to) {
  return check(
    await client
      .from('cal_events')
      .select(EVENT_COLUMNS)
      .eq('yearly', false)
      .lte('date', to)
      .or(`end_date.gte.${from},and(end_date.is.null,date.gte.${from})`)
      .order('id'),
  );
}

/*
 * loadYearlyEvents() — ALL the yearly events (birthdays, anniversaries…),
 * whatever their date. There are only a few, so they're loaded once when the
 * calendar opens (and again on every refresh), and app.js places each one on
 * the right day of every year (docs/calendar.md §3.4 and §5).
 * Returns a list shaped like loadEvents(), with yearly: true.
 */
export async function loadYearlyEvents() {
  return check(
    await client.from('cal_events').select(EVENT_COLUMNS).eq('yearly', true).order('id'),
  );
}

/*
 * searchEvents(text) — the events whose title contains "text", upper/lower
 * case ignored (docs/calendar.md §3.6), ordered by date, at most 100.
 * "ilike" = the database's "contains, ignoring case": the % signs around the
 * text mean "anything before / anything after". The characters % and _ have
 * a special meaning there, so a backslash in front of them (and of a
 * backslash itself) makes them count as normal characters.
 */
export async function searchEvents(text) {
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  return check(
    await client.from('cal_events').select(EVENT_COLUMNS).ilike('title', pattern).order('date').limit(100),
  );
}

/*
 * saveEvent(fields, id) — saves an event and gives back the saved row.
 *   id empty → a NEW event is added ("insert");
 *   id given → that event is changed ("update").
 * fields = { date, end_date, yearly, time, emoji, title, owner, maybe }
 * (end_date, time and title may be null).
 * ".select(...)" asks the database to send back the saved row, so the app
 * shows exactly what was stored.
 * If the event was deleted by the other person in the meantime, the update
 * changes nothing: then it throws an error with code 'gone', which the form
 * turns into "This event no longer exists" (docs/calendar.md §3.8).
 */
export async function saveEvent(fields, id) {
  if (!id) {
    return check(await client.from('cal_events').insert(fields).select(EVENT_COLUMNS).single());
  }
  const rows = check(await client.from('cal_events').update(fields).eq('id', id).select(EVENT_COLUMNS));
  if (rows.length === 0) throw Object.assign(new Error('event gone'), { code: 'gone' });
  return rows[0];
}

/*
 * deleteEvent(id) — deletes an event for good.
 * (The form asks "Delete this event?" before calling this.)
 */
export async function deleteEvent(id) {
  check(await client.from('cal_events').delete().eq('id', id));
}
