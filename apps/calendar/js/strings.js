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
    'cal.showPast': 'Mostra giorni passati', // screen readers: the "past" (clock) on/off button
    'cal.search': 'Cerca eventi',      // the 🔍 button and the title of the search panel
    'cal.searchPlaceholder': 'Parte del titolo…', // grey hint inside the search field
    'cal.noResults': 'Nessun evento trovato.',
    // Settings (places)
    'cal.settings': 'Impostazioni',
    'cal.places': 'Luoghi',
    'cal.addPlace': 'Aggiungi luogo',
    'cal.newPlace': 'Nuovo luogo',       // title of the form when adding
    'cal.editPlace': 'Modifica luogo',   // title of the form when changing
    'cal.placeName': 'Nome',
    'cal.placeNameRequired': 'Scrivi un nome.',
    'cal.placeNameTaken': 'Esiste già un luogo con questo nome.',
    'cal.placeColor': 'Colore',
    'cal.countsVacation': 'Conta come vacanza',
    'cal.moveUp': 'Sposta su',
    'cal.moveDown': 'Sposta giù',
    'cal.confirmDeletePlace': 'Eliminare questo luogo?',
    'cal.placeUsed': 'Questo luogo è usato in {n} giorni: scegli quale mettere al suo posto.',
    'cal.placeUsedOne': 'Questo luogo è usato in 1 giorno: scegli quale mettere al suo posto.',
    'cal.replaceWith': 'Sostituisci con',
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
    // What screen readers say for the 🏖 counter in the top bar. {year} and {n}
    // are replaced by the year and the number of vacation days.
    'cal.vacationDays': 'Giorni di vacanza nel {year}: {n}',
    'cal.noPlace': 'nessuno',          // the choice that clears a day's place (and home / office)
    // Home / office (day sheet, and screen readers on the rows)
    'cal.work': 'Dove lavoro',
    'cal.workHome': 'Da casa',
    'cal.workOffice': 'In ufficio',
    'cal.workNoPerson': 'Il tuo account non è collegato a Nico o Cri.',
    // Events (day sheet and event form)
    'cal.events': 'Eventi',
    'cal.addEvent': 'Aggiungi evento',
    'cal.newEvent': 'Nuovo evento',     // title of the form when adding
    'cal.editEvent': 'Modifica evento', // title of the form when changing
    'cal.eventTitle': 'Titolo',
    'cal.emojiRequired': "Scegli un'emoji.",
    'cal.date': 'Data',
    'cal.time': 'Ora',
    'cal.multiDay': 'Dura più giorni',  // switch that shows the end date
    'cal.endDate': 'Fine',              // the last day of a multi-day event
    'cal.endBeforeStart': "La fine non può essere prima dell'inizio.",
    'cal.yearly': 'Ripeti ogni anno',  // switch for birthdays, anniversaries…
    'cal.maybe': 'Forse',              // switch: not sure it will happen (shown in red)
    'cal.maybeSr': 'forse',            // read by screen readers before a "maybe" event
    'cal.emoji': 'Emoji',
    'cal.otherEmoji': 'altra…',     // field in the emoji menu to type any emoji
    'cal.noEmoji': 'nessuna',       // removes the emoji
    'cal.owner': 'Di chi è',
    'cal.ownerNico': 'Nico',
    'cal.ownerCri': 'Cri',
    'cal.ownerBoth': 'Entrambi',
    'cal.save': 'Salva',
    'cal.cancel': 'Annulla',
    'cal.delete': 'Elimina',
    'cal.confirmDelete': 'Eliminare questo evento?',
    'cal.yesDelete': 'Sì, elimina',
    'cal.eventGone': 'Questo evento non esiste più.', // the other person deleted it meanwhile
    'cal.moved': 'Spostato a {date}',  // after drag and drop; {date} = e.g. "lun 5 gen"
    'cal.undo': 'Annulla',             // button on that message: puts the event back
    'cal.noEvents': 'Nessun evento',
  },
  en: {
    'cal.today': 'Today',
    'cal.goToToday': 'Go to today',
    'cal.showPast': 'Show past days',
    'cal.search': 'Search events',
    'cal.searchPlaceholder': 'Part of the title…',
    'cal.noResults': 'No events found.',
    'cal.settings': 'Settings',
    'cal.places': 'Places',
    'cal.addPlace': 'Add place',
    'cal.newPlace': 'New place',
    'cal.editPlace': 'Edit place',
    'cal.placeName': 'Name',
    'cal.placeNameRequired': 'Write a name.',
    'cal.placeNameTaken': 'A place with this name already exists.',
    'cal.placeColor': 'Colour',
    'cal.countsVacation': 'Counts as vacation',
    'cal.moveUp': 'Move up',
    'cal.moveDown': 'Move down',
    'cal.confirmDeletePlace': 'Delete this place?',
    'cal.placeUsed': 'This place is used on {n} days: choose which place to put there instead.',
    'cal.placeUsedOne': 'This place is used on 1 day: choose which place to put there instead.',
    'cal.replaceWith': 'Replace with',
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
    'cal.vacationDays': 'Holiday days in {year}: {n}',
    'cal.noPlace': 'none',
    'cal.work': 'Where I work',
    'cal.workHome': 'From home',
    'cal.workOffice': 'At the office',
    'cal.workNoPerson': 'Your account is not linked to Nico or Cri.',
    'cal.events': 'Events',
    'cal.addEvent': 'Add event',
    'cal.newEvent': 'New event',
    'cal.editEvent': 'Edit event',
    'cal.eventTitle': 'Title',
    'cal.emojiRequired': 'Choose an emoji.',
    'cal.date': 'Date',
    'cal.time': 'Time',
    'cal.multiDay': 'Lasts several days',
    'cal.endDate': 'End date',
    'cal.endBeforeStart': 'The end date cannot be before the start date.',
    'cal.yearly': 'Repeats every year',
    'cal.maybe': 'Maybe',
    'cal.maybeSr': 'maybe',
    'cal.emoji': 'Emoji',
    'cal.otherEmoji': 'other…',
    'cal.noEmoji': 'none',
    'cal.owner': 'Whose',
    'cal.ownerNico': 'Nico',
    'cal.ownerCri': 'Cri',
    'cal.ownerBoth': 'Both',
    'cal.save': 'Save',
    'cal.cancel': 'Cancel',
    'cal.delete': 'Delete',
    'cal.confirmDelete': 'Delete this event?',
    'cal.yesDelete': 'Yes, delete',
    'cal.eventGone': 'This event no longer exists.',
    'cal.moved': 'Moved to {date}',
    'cal.undo': 'Undo',
    'cal.noEvents': 'No events',
  },
});
