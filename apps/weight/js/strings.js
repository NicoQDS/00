/*
 * =============================================================================
 * apps/weight/js/strings.js — Peso's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the Peso app. They're added to the shared texts
 *   of core/js/i18n.js, so the code reads them with t('wt.…').
 *   All keys start with "wt." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/weight/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'wt.current': 'Peso attuale',        // screen readers: the big number
    'wt.lastEntry': 'Ultimo inserimento:', // screen readers: the date near it
    'wt.empty': 'Nessun peso salvato.',
    'wt.emptyMine': 'Tocca + per inserire il primo peso.',
    // The chart (js/chart.js) and its range pills
    'wt.chart': 'Grafico del peso',
    'wt.range': 'Periodo',
    'wt.range6': '6M',                   // months; the next ones: years
    'wt.range12': '1A',
    'wt.range24': '2A',
    'wt.range36': '3A',
    'wt.range60': '5A',
    'wt.rangeAll': 'Max',
    // The second card: three groups of three numbers
    'wt.change': 'Variazione',
    'wt.week': '1 settimana',
    'wt.month': '1 mese',
    'wt.year': '1 anno',
    'wt.min': 'Minimo',
    'wt.average': 'Media',
    'wt.max': 'Massimo',
    'wt.goalTitle': 'Obiettivo e BMI',
    'wt.goal': 'Obiettivo',
    'wt.toGo': 'Mancano',
    'wt.bmi': 'BMI',
    'wt.bmi.under': 'sottopeso',
    'wt.bmi.normal': 'normopeso',
    'wt.bmi.over': 'sovrappeso',
    'wt.bmi.obese': 'obesità',
    // The weight form (js/entry-form.js)
    'wt.entry': 'Inserisci peso',        // its title, and the +'s name
    'wt.date': 'Data',
    'wt.weight': 'Peso',
    'wt.delete': 'Elimina',
    'wt.confirmDelete': 'Eliminare il peso del {day}? Non si può annullare.', // {day} = the date
    'wt.yesDelete': 'Sì, elimina',
    'wt.wrong': 'Controlla i campi in rosso.',
    'wt.cancel': 'Annulla',
    'wt.save': 'Salva',
    // The goal form (js/goal-form.js)
    'wt.goalForm': 'Obiettivo e altezza', // its title, and the button's name
    'wt.height': 'Altezza',
    'wt.goalHint': 'Lascia vuoto un campo per non usarlo. L\'altezza serve solo per il BMI, pensato per gli adulti.',
    // The bottom bar
    'wt.history': 'Storico',             // the list of saved days (js/history.js)
    'wt.weightOf': 'Peso di {name}',     // screen readers: the person button
  },
  en: {
    'wt.current': 'Current weight',
    'wt.lastEntry': 'Last entry:',
    'wt.empty': 'No weight saved yet.',
    'wt.emptyMine': 'Tap + to enter the first weight.',
    'wt.chart': 'Weight chart',
    'wt.range': 'Period',
    'wt.range6': '6M',                   // months; the next ones: years
    'wt.range12': '1Y',
    'wt.range24': '2Y',
    'wt.range36': '3Y',
    'wt.range60': '5Y',
    'wt.rangeAll': 'Max',
    'wt.change': 'Change',
    'wt.week': '1 week',
    'wt.month': '1 month',
    'wt.year': '1 year',
    'wt.min': 'Lowest',
    'wt.average': 'Average',
    'wt.max': 'Highest',
    'wt.goalTitle': 'Goal and BMI',
    'wt.goal': 'Goal',
    'wt.toGo': 'To go',
    'wt.bmi': 'BMI',
    'wt.bmi.under': 'underweight',
    'wt.bmi.normal': 'normal',
    'wt.bmi.over': 'overweight',
    'wt.bmi.obese': 'obesity',
    'wt.entry': 'Enter weight',
    'wt.date': 'Date',
    'wt.weight': 'Weight',
    'wt.delete': 'Delete',
    'wt.confirmDelete': 'Delete the weight of {day}? This can\'t be undone.',
    'wt.yesDelete': 'Yes, delete',
    'wt.wrong': 'Check the fields in red.',
    'wt.cancel': 'Cancel',
    'wt.save': 'Save',
    'wt.goalForm': 'Goal and height',
    'wt.height': 'Height',
    'wt.goalHint': 'Leave a field empty not to use it. The height is only for the BMI, which is meant for adults.',
    'wt.history': 'History',
    'wt.weightOf': '{name}\'s weight',
  },
});
