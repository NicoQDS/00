/*
 * =============================================================================
 * apps/networth/js/items.js — the fixed list of Patrimonio's items
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Every item of the category cards (docs/networth.md §3.4): its name, its
 *   category and how much of it counts. The items can be changed
 *   ONLY here: the app has no way to add, rename or delete one. The app only
 *   changes the AMOUNTS. These and the notes behind the "i" (e.g. which banks)
 *   are in the database (js/db.js); the notes are changed only in Supabase.
 *
 *   PRIVACY: this file is public, like the whole repo. Never write amounts,
 *   account numbers or the names of banks and funds here.
 *
 * WHO USES IT
 *   apps/networth/js/app.js.
 *
 * HOW TO CHANGE THE ITEMS
 *   - The order here is the order in the cards.
 *   - key: the item's fixed code, at most 50 characters. The database finds the
 *     amount and the saved months by it, so NEVER change the key of an existing
 *     item (its amount would go back to 0). Names can change freely.
 *   - category: 'immobili', 'banche', 'portafoglio' or 'previdenza'.
 *   - share: how much of the amount counts: 1 = all, 0.5 = half (shared account).
 *   - name: in Italian and English, generic.
 *   - Removing an item also takes it out of the total; in the months already
 *     saved its value becomes "Non suddiviso" (grey on the chart).
 *   Then increase APP_VERSION in sw.js, as for every change.
 * =============================================================================
 */

export const ITEMS = [
  { key: 'home', category: 'immobili', share: 1, name: { it: 'Casa', en: 'Home' } },
  { key: 'mortgage', category: 'immobili', share: 1, name: { it: 'Mutuo', en: 'Mortgage' } },
  { key: 'bank-100', category: 'banche', share: 1, name: { it: 'Conti bancari', en: 'Bank accounts' } },
  { key: 'bank-50', category: 'banche', share: 0.5, name: { it: 'Conti bancari', en: 'Bank accounts' } },
  { key: 'others', category: 'banche', share: 1, name: { it: 'Altro', en: 'Others' } },
  { key: 'securities', category: 'portafoglio', share: 1, name: { it: 'Titoli', en: 'Securities' } },
  { key: 'to-be-invested', category: 'portafoglio', share: 1, name: { it: 'Da investire', en: 'To be invested' } },
  { key: 'pension-fund', category: 'previdenza', share: 1, name: { it: 'Fondo pensione', en: 'Pension fund' } },
];
