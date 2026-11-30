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
 *   So far: the places (cal_places) and the night place of each day (cal_days).
 *   Events, settings and backups are added in later steps.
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
 * loadPlaces() — all the places (Cartabbia, Boffalora, Vacanza, -, …), in the
 * order chosen in Settings (the "sort" column).
 * Returns a list like:
 *   [{ id: 1, name: 'Cartabbia', color: '#7FD3F7', is_vacation: false, sort: 1 }, …]
 * Called when the calendar opens and when it refreshes.
 */
export async function loadPlaces() {
  return check(
    await client.from('cal_places').select('id, name, color, is_vacation, sort').order('sort'),
  );
}

/*
 * loadDays(from, to) — the saved information of every day from "from" to "to"
 * (both "YYYY-MM-DD", both included).
 * Only days with something set have a row in the database (docs/calendar.md
 * §5), so days with nothing set are simply missing from the answer.
 * Returns a list like:
 *   [{ date: '2026-12-05', place_id: 3, marker_emoji: null }, …]
 * Called for the days on screen when the calendar opens, when more days are
 * added while scrolling, and when it refreshes.
 */
export async function loadDays(from, to) {
  return check(
    await client
      .from('cal_days')
      .select('date, place_id, marker_emoji')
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
 * otherwise insert a new one". Only the place column is sent, so a marker
 * emoji already saved on that day stays as it is.
 *
 * Clearing a place takes two steps, because the database only keeps a day's
 * row while it has a place OR a marker (a rule in supabase/calendar.sql):
 *   1. delete the row if it has no marker (then nothing is left on that day);
 *   2. otherwise (it has a marker) just empty its place.
 * Both steps are safe to run in any case: step 2 finds no row if step 1
 * deleted it. This way it's right even if the other person has just added
 * or removed a marker on the same day.
 */
export async function saveDayPlace(date, placeId) {
  if (placeId !== null) {
    check(await client.from('cal_days').upsert({ date, place_id: placeId }, { onConflict: 'date' }));
    return;
  }
  check(await client.from('cal_days').delete().eq('date', date).is('marker_emoji', null));
  check(await client.from('cal_days').update({ place_id: null }).eq('date', date));
}
