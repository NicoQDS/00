/*
 * =============================================================================
 * apps/chfeur/js/db.js — everything CHF-EUR reads from / saves to Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job. The rest of the app never talks to
 *   the database directly, only through these functions: who is
 *   logged in, the conversion providers, the conversions done and the signal's
 *   limits (tables in supabase/chfeur.sql).
 *
 * WHO USES IT
 *   apps/chfeur/js/app.js, providers-form.js, conversion-form.js and signal.js.
 * =============================================================================
 */

import { client } from '../../../core/js/supabase.js';

/*
 * loadMyPerson() — who is logged in: 'nico' or 'cri' (from their name in
 * the members table), or null. Only used to give Nico his own main colours
 * (the same as in the other apps, core/css/base.css).
 * "await" waits for the database's answer, which is { data, error }; an error
 * is thrown, so the caller can show a message.
 * (Same function as in apps/lists/js/db.js and apps/networth/js/db.js.)
 */
export async function loadMyPerson() {
  const { data, error } = await client.from('members').select('name').single();
  if (error) throw error;
  const person = data.name.trim().toLowerCase();
  return person === 'nico' || person === 'cri' ? person : null;
}

// The columns of a provider that the app reads.
const PROVIDER_COLUMNS = 'id, name, fee_bp';

// The starting providers, shown until the table exists in Supabase (the same
// ones are in supabase/chfeur.sql).
export const START_PROVIDERS = [
  { id: 1, name: 'Cash', fee_bp: 0 },
  { id: 2, name: 'IBANI', fee_bp: 40 },
  { id: 3, name: 'Corner', fee_bp: 95 },
];

/*
 * toProvider(row) — a provider as the database sent it, with its fee made sure to
 * be a real number ("numeric" columns may arrive as text).
 */
function toProvider(row) {
  return { ...row, fee_bp: Number(row.fee_bp) };
}

/*
 * loadProviders() — who converts francs into euros, oldest first:
 *   [{ id, name, fee_bp }, …]   (fee_bp = the fee in basis points, 40 = 0,40%).
 * Returns null when the table isn't there yet (supabase/chfeur.sql not run;
 * Supabase then answers with code PGRST205).
 * Called when the page opens, and by the providers window after a failed save.
 */
export async function loadProviders() {
  const { data, error } = await client.from('ce_providers').select(PROVIDER_COLUMNS).order('id');
  if (error?.code === 'PGRST205') return null;
  if (error) throw error;
  return data.map(toProvider);
}

/*
 * createProvider(fields) — adds a provider ({ name, fee_bp }) and gives it back
 * with its id. A name already taken is refused with code '23505'.
 */
export async function createProvider(fields) {
  const { data, error } = await client.from('ce_providers').insert(fields).select(PROVIDER_COLUMNS).single();
  if (error) throw error;
  return toProvider(data);
}

/*
 * saveProvider(id, fields) — changes the name or the fee and gives the provider
 * back. If the other person deleted it meanwhile: an error with code 'gone'.
 */
export async function saveProvider(id, fields) {
  const { data, error } = await client.from('ce_providers').update(fields).eq('id', id).select(PROVIDER_COLUMNS);
  if (error) throw error;
  if (data.length === 0) throw Object.assign(new Error('provider gone'), { code: 'gone' });
  return toProvider(data[0]);
}

/*
 * deleteProvider(id) — deletes a provider, for good (after "Yes, delete").
 */
export async function deleteProvider(id) {
  const { error } = await client.from('ce_providers').delete().eq('id', id);
  if (error) throw error;
}

// The columns of a conversion that the app reads.
const CONVERSION_COLUMNS = 'id, day, chf, eur, fee_bp, provider';

// Supabase sends at most 1000 rows per request, so they are read in pages.
const PAGE = 1000;

/*
 * toConversion(row) — a conversion with its numbers made sure to be real numbers.
 */
function toConversion(row) {
  return { ...row, chf: Number(row.chf), eur: Number(row.eur), fee_bp: Number(row.fee_bp) };
}

/*
 * loadConversions() — every conversion written down by either person:
 *   [{ id, day: '2026-12-31', chf, eur, fee_bp, provider: 'IBANI' }, …].
 * Returns null when the table isn't there yet, as loadProviders() does.
 * Called when the page opens.
 */
export async function loadConversions() {
  const list = [];
  for (;;) {
    const { data, error } = await client.from('ce_conversions').select(CONVERSION_COLUMNS)
      .order('id').range(list.length, list.length + PAGE - 1);
    if (error?.code === 'PGRST205') return null;
    if (error) throw error;
    list.push(...data.map(toConversion));
    if (data.length < PAGE) return list;
  }
}

/*
 * saveConversion(id, fields) — adds a conversion (id = null) or changes a saved
 * one, and gives it back. fields: { day, chf, eur, fee_bp, provider }.
 * If the other person deleted it meanwhile: an error with code 'gone'.
 */
export async function saveConversion(id, fields) {
  const table = client.from('ce_conversions');
  const { data, error } = await (id === null ? table.insert(fields) : table.update(fields).eq('id', id))
    .select(CONVERSION_COLUMNS);
  if (error) throw error;
  if (data.length === 0) throw Object.assign(new Error('conversion gone'), { code: 'gone' });
  return toConversion(data[0]);
}

/*
 * deleteConversion(id) — deletes a conversion, for good (after "Yes, delete").
 */
export async function deleteConversion(id) {
  const { error } = await client.from('ce_conversions').delete().eq('id', id);
  if (error) throw error;
}

/*
 * toLimits(row) — the signal's limits with their numbers made sure to be real numbers.
 */
function toLimits(row) {
  return { yellow_from: Number(row.yellow_from), green_above: Number(row.green_above) };
}

/*
 * loadLimits() — the signal's limits, in percent: { yellow_from: 50, green_above: 75 }.
 * Returns null when the table isn't there yet, as loadProviders() does.
 * Called when the page opens.
 */
export async function loadLimits() {
  const { data, error } = await client.from('ce_signal').select('yellow_from, green_above').single();
  if (error?.code === 'PGRST205') return null;
  if (error) throw error;
  return toLimits(data);
}

/*
 * saveLimits(limits) — saves the two limits, for both people, and gives them back.
 * The table has only one row, with id 1.
 */
export async function saveLimits(limits) {
  const { data, error } = await client.from('ce_signal').update(limits).eq('id', 1)
    .select('yellow_from, green_above').single();
  if (error) throw error;
  return toLimits(data);
}
