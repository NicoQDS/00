/*
 * =============================================================================
 * apps/calendar/js/strings.js — the calendar's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the calendar. They're added to the shared texts of
 *   core/js/i18n.js, so the calendar's code reads them with t('cal.…').
 *   All keys start with "cal." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'cal.comingSoon': 'Il calendario arriva nel prossimo passo.',
  },
  en: {
    'cal.comingSoon': 'The calendar arrives in the next step.',
  },
});
