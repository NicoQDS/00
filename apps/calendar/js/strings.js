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
    'cal.today': 'Oggi',          // the "Today" button in the bottom bar
    'cal.past': 'Passato',      // the "past" on/off button in the bottom bar (short: it's under an icon)
    'cal.filter': 'Filtro',     // the filter on/off button in the bottom bar: hides the other person's events
    'cal.more': 'Altre opzioni',  // screen readers: the ⋮ menu button in the top bar
    'cal.search': 'Cerca',      // the 🔍 button and the title of the search panel
    'cal.searchPlaceholder': 'Parte del titolo…', // grey hint inside the search field
    'cal.noResults': 'Nessun evento trovato.',
    // Settings (places)
    'cal.settings': 'Impostazioni',
    // Garbage schedule (the ⋮ menu item, its pop-up, js/garbage.js)
    'cal.garbage': 'Rifiuti',                 // the ⋮ menu item
    'cal.garbageTitle': 'Calendario rifiuti',   // the pop-up's title
    // The garbage types: names in the legend and for screen readers.
    'cal.wasteUmido': 'Umido',
    'cal.wastePlastica': 'Plastica',
    'cal.wasteCarta': 'Carta',
    'cal.wasteVetro': 'Vetro',
    'cal.wasteResiduo': 'Residuo',
    'cal.wastePannolini': 'Pannolini',
    // Backup
    'cal.backup': 'Backup',
    'cal.downloadBackup': 'Scarica backup',
    'cal.restoreBackup': 'Ripristina da backup',
    'cal.lastBackup': 'Ultimo backup su questo telefono: {date}',
    'cal.never': 'mai',
    'cal.backupDone': 'Backup scaricato.',
    'cal.notABackup': 'Questo file non è un backup del calendario.',
    'cal.restoreSummary': 'Backup del {date} · eventi: {events} · luoghi: {places} · giorni: {days}',
    'cal.restoreWarning': 'Tutti i dati attuali del calendario verranno sostituiti. Prima viene scaricato un backup dei dati attuali.',
    'cal.yesRestore': 'Sì, ripristina',
    'cal.restoreDone': 'Backup ripristinato.',
    'cal.backupReminder': 'Nessun backup da più di 30 giorni.',
    'cal.backupNow': 'Scarica',
    'cal.dayList': 'Elenco dei giorni',
    'cal.nightPlace': 'Dove dormiamo', // title of the place list in the day sheet
    'cal.noPlace': 'nessuno',          // the choice that clears a day's place (and home / office)
    // Full place names in the day sheet's place list (placeName() in app.js)
    'cal.placeCa': 'Cartabbia',
    'cal.placeBo': 'Boffalora',
    'cal.placeVac': 'Vacanza',
    // Home / office (day sheet, and screen readers on the rows)
    'cal.work': 'Dove lavoro',
    'cal.awayNote': 'Vacanza: dove / cosa', // vacation day's text, in the day sheet
    'cal.workHome': 'Da casa',
    'cal.workOffice': 'In ufficio',
    'cal.workTrip': 'In trasferta',
    'cal.workNoPerson': 'Il tuo account non è collegato a Nico o Cri.',
    // Events (day sheet and event form)
    'cal.events': 'Eventi',
    'cal.addEvent': 'Aggiungi evento',
    'cal.addBirthday': 'compleanno', // the "+ Compleanno" button: a new event with 🎂, every year
    'cal.newEvent': 'Nuovo evento',     // title of the form when adding
    'cal.editEvent': 'Modifica evento', // title of the form when changing
    'cal.eventTitle': 'Titolo',
    'cal.eventDescription': 'Descrizione',
    'cal.emojiRequired': "Inserisci una sola emoji.",
    'cal.date': 'Data',
    'cal.time': 'Ora',
    'cal.multiDay': 'Dura più giorni',  // switch that shows the end date
    'cal.endDate': 'Fine',              // the last day of a multi-day event
    'cal.endBeforeStart': "La fine non può essere prima dell'inizio.",
    'cal.yearly': 'Ripeti ogni anno',  // switch for birthdays, anniversaries…
    'cal.maybe': 'Forse',              // switch: not sure it will happen (shown in red)
    'cal.maybeSr': 'forse',            // read by screen readers before a "maybe" event
    'cal.emoji': 'Emoji',
    'cal.owner': 'Di chi è',
    'cal.ownerNico': 'Nico',
    'cal.ownerCri': 'Cri',
    'cal.ownerBoth': 'Entrambi',
    'cal.save': 'Salva',
    'cal.cancel': 'Annulla',
    'cal.delete': 'Elimina',
    'cal.duplicate': 'Duplica evento', // the copy button in the event form
    'cal.confirmDelete': 'Eliminare questo evento?',
    'cal.yesDelete': 'Sì, elimina',
    'cal.eventGone': 'Questo evento non esiste più.', // the other person deleted it meanwhile
    'cal.moved': 'Spostato a {date}',  // after drag and drop; {date} = e.g. "lun 5 gen"
    'cal.undo': 'Annulla',             // button on that message: puts the event back
    'cal.noEvents': 'Nessun evento',
  },
  en: {
    'cal.today': 'Today',
    'cal.past': 'Past',
    'cal.filter': 'Filter',
    'cal.more': 'More options',
    'cal.search': 'Search',
    'cal.searchPlaceholder': 'Part of the title…',
    'cal.noResults': 'No events found.',
    'cal.settings': 'Settings',
    'cal.garbage': 'Garbage',
    'cal.garbageTitle': 'Garbage calendar',
    'cal.wasteUmido': 'Organic',
    'cal.wastePlastica': 'Plastic',
    'cal.wasteCarta': 'Paper',
    'cal.wasteVetro': 'Glass',
    'cal.wasteResiduo': 'Residual',
    'cal.wastePannolini': 'Diapers',
    'cal.backup': 'Backup',
    'cal.downloadBackup': 'Download backup',
    'cal.restoreBackup': 'Restore from backup',
    'cal.lastBackup': 'Last backup on this phone: {date}',
    'cal.never': 'never',
    'cal.backupDone': 'Backup downloaded.',
    'cal.notABackup': 'This file is not a calendar backup.',
    'cal.restoreSummary': 'Backup of {date} · events: {events} · places: {places} · days: {days}',
    'cal.restoreWarning': 'All current calendar data will be replaced. A backup of the current data is downloaded first.',
    'cal.yesRestore': 'Yes, restore',
    'cal.restoreDone': 'Backup restored.',
    'cal.backupReminder': 'No backup for more than 30 days.',
    'cal.backupNow': 'Download',
    'cal.dayList': 'List of days',
    'cal.nightPlace': 'Where we sleep',
    'cal.noPlace': 'none',
    'cal.placeCa': 'Cartabbia',
    'cal.placeBo': 'Boffalora',
    'cal.placeVac': 'Vacation',
    'cal.work': 'Where I work',
    'cal.awayNote': 'Vacation: where / what',
    'cal.workHome': 'From home',
    'cal.workOffice': 'At the office',
    'cal.workTrip': 'On a business trip',
    'cal.workNoPerson': 'Your account is not linked to Nico or Cri.',
    'cal.events': 'Events',
    'cal.addEvent': 'Add event',
    'cal.addBirthday': 'birthday',
    'cal.newEvent': 'New event',
    'cal.editEvent': 'Edit event',
    'cal.eventTitle': 'Title',
    'cal.eventDescription': 'Description',
    'cal.emojiRequired': 'Enter exactly one emoji.',
    'cal.date': 'Date',
    'cal.time': 'Time',
    'cal.multiDay': 'Lasts several days',
    'cal.endDate': 'End date',
    'cal.endBeforeStart': 'The end date cannot be before the start date.',
    'cal.yearly': 'Repeats every year',
    'cal.maybe': 'Maybe',
    'cal.maybeSr': 'maybe',
    'cal.emoji': 'Emoji',
    'cal.owner': 'Whose',
    'cal.ownerNico': 'Nico',
    'cal.ownerCri': 'Cri',
    'cal.ownerBoth': 'Both',
    'cal.save': 'Save',
    'cal.cancel': 'Cancel',
    'cal.delete': 'Delete',
    'cal.duplicate': 'Duplicate event',
    'cal.confirmDelete': 'Delete this event?',
    'cal.yesDelete': 'Yes, delete',
    'cal.eventGone': 'This event no longer exists.',
    'cal.moved': 'Moved to {date}',
    'cal.undo': 'Undo',
    'cal.noEvents': 'No events',
  },
});
