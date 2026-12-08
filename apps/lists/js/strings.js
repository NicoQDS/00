/*
 * =============================================================================
 * apps/lists/js/strings.js — the Liste app's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the Liste app. They're added to the shared texts of
 *   core/js/i18n.js, so the code reads them with t('lst.…').
 *   All keys start with "lst." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/lists/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'lst.shopping': 'Spesa',            // first tab
    'lst.todo': 'To do',                // second tab
    'lst.gifts': 'Regali',              // third tab
    'lst.comingSoon': 'In arrivo.',     // text of the empty tabs
    'lst.filter': 'Filtro casa',        // screen readers: the Tutti / VA / BO buttons
    'lst.all': 'Tutti',
    'lst.clearGroup': 'Mostra tutti i gruppi', // screen readers: the ✕ group chip
    'lst.quantity': 'Quantità',
    'lst.empty': 'Nessun elemento.',
  },
  en: {
    'lst.shopping': 'Shopping',
    'lst.todo': 'To do',
    'lst.gifts': 'Gifts',
    'lst.comingSoon': 'Coming soon.',
    'lst.filter': 'House filter',
    'lst.all': 'All',
    'lst.clearGroup': 'Show all groups',
    'lst.quantity': 'Quantity',
    'lst.empty': 'No items.',
  },
});
