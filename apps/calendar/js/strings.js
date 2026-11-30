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
    'cal.weekFull': 'Settimana',  // read aloud by screen readers before the week number
    'cal.dayList': 'Elenco dei giorni',
    'cal.nightPlace': 'Dove dormiamo', // title of the place list in the day sheet
    // What screen readers say for the 🏖 counter in the top bar. {year} and {n}
    // are replaced by the year and the number of vacation days.
    'cal.vacationDays': 'Giorni di vacanza nel {year}: {n}',
    'cal.noPlace': 'nessuno',          // the choice that clears a day's place
  },
  en: {
    'cal.today': 'Today',
    'cal.goToToday': 'Go to today',
    'cal.weekFull': 'Week',
    'cal.dayList': 'List of days',
    'cal.nightPlace': 'Where we sleep',
    'cal.vacationDays': 'Holiday days in {year}: {n}',
    'cal.noPlace': 'none',
  },
});
