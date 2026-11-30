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
    'cal.today': 'Oggi',          // the "Today" button in the top bar
    'cal.goToToday': 'Vai a oggi', // what screen readers say for the "Today" button
    'cal.week': 'Sett.',          // before the week number on Mondays: "Sett. 12"
    'cal.weekFull': 'Settimana',  // the same, read aloud by screen readers
    'cal.dayList': 'Elenco dei giorni',
    'cal.nightPlace': 'Dove dormiamo', // title of the place list in the day sheet
    'cal.noPlace': 'nessuno',          // the choice that clears a day's place
    // Translations of place NAMES (data from the database). Key = "cal.place."
    // + the exact name saved in Settings. A place without a line here is
    // shown with its own name in both languages. If you rename a place in
    // Settings, rename its key here too.
    'cal.place.Vacanza': 'Vacanza',
  },
  en: {
    'cal.today': 'Today',
    'cal.goToToday': 'Go to today',
    'cal.week': 'Wk',
    'cal.weekFull': 'Week',
    'cal.dayList': 'List of days',
    'cal.nightPlace': 'Where we sleep',
    'cal.noPlace': 'none',
    'cal.place.Vacanza': 'Holiday',
  },
});
