/*
 * =============================================================================
 * apps/chfeur/js/strings.js — CHF-EUR's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the CHF-EUR app. They're added to the shared texts
 *   of core/js/i18n.js, so the code reads them with t('ce.…').
 *   All keys start with "ce." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/chfeur/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'ce.add': 'Aggiungi', // screen readers: the + in the top bar
  },
  en: {
    'ce.add': 'Add',
  },
});
