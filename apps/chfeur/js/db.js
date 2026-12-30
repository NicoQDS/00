/*
 * =============================================================================
 * apps/chfeur/js/db.js — everything CHF-EUR reads from Supabase
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Small functions, one per database job. The rest of the app never talks to
 *   the database directly, only through these functions. CHF-EUR has no tables
 *   of its own yet: for now it only asks who is logged in.
 *
 * WHO USES IT
 *   apps/chfeur/js/app.js.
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
