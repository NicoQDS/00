/*
 * =============================================================================
 * apps/networth/js/strings.js — Patrimonio's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the Patrimonio app. They're added to the shared texts
 *   of core/js/i18n.js, so the code reads them with t('nw.…').
 *   All keys start with "nw." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/networth/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'nw.total': 'Patrimonio netto',      // the total at the bottom
    // The 4 categories (docs/networth.md §3.3); keys = the database values.
    'nw.cat.immobili': 'Immobili',
    'nw.cat.banche': 'Liquidità',        // shown as Liquidità; the database value stays "banche"
    'nw.cat.portafoglio': 'Portafoglio',
    'nw.cat.previdenza': 'Previdenza',
    'nw.categories': 'Categorie',         // title of the Categories card
    // The Total card (the chart, js/chart.js)
    'nw.range': 'Periodo del grafico',   // screen readers: the range pills
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1A',
    'nw.range24': '2A',
    'nw.range36': '3A',
    'nw.range60': '5A',
    'nw.rangeAll': 'Max',
    // The form (js/entry-form.js)
    'nw.entry': 'Inserisci valori',      // its title, and the +'s name
    'nw.date': 'Data',
    'nw.amount': 'importo',              // screen readers: the two fields of a line
    'nw.percent': '% da considerare',
    'nw.turMissing': 'TUR non raggiungibile',
    'nw.lastEntry': 'Ultimo inserimento:', // screen readers: the date near the total
    'nw.delete': 'Elimina',
    'nw.confirmDelete': 'Eliminare tutti i valori del {day}? Non si può annullare.', // {day} = the date
    'nw.yesDelete': 'Sì, elimina',
    'nw.history': 'Storico',             // the list of saved days (js/history.js)
    'nw.historyEmpty': 'Nessun valore salvato.',
    'nw.netWorthOf': 'Patrimonio di {name}', // screen readers: the bottom bar's two buttons
    'nw.both': 'Patrimonio totale di Nico e Cri',
    'nw.wrongNumber': 'Controlla i campi in rosso.',
    'nw.cancel': 'Annulla',
    'nw.save': 'Salva',
  },
  en: {
    'nw.total': 'Net worth',
    'nw.cat.immobili': 'Real estate',
    'nw.cat.banche': 'Liquidity',
    'nw.cat.portafoglio': 'Portfolio',
    'nw.cat.previdenza': 'Retirement',
    'nw.categories': 'Categories',
    'nw.range': 'Chart period',
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1Y',
    'nw.range24': '2Y',
    'nw.range36': '3Y',
    'nw.range60': '5Y',
    'nw.rangeAll': 'Max',
    'nw.entry': 'Enter values',
    'nw.date': 'Date',
    'nw.amount': 'amount',
    'nw.percent': '% to be considered',
    'nw.turMissing': 'TUR not reachable',
    'nw.lastEntry': 'Last entry:',
    'nw.delete': 'Delete',
    'nw.confirmDelete': 'Delete all the values of {day}? This can\'t be undone.',
    'nw.yesDelete': 'Yes, delete',
    'nw.history': 'History',
    'nw.historyEmpty': 'Nothing saved yet.',
    'nw.netWorthOf': '{name}\'s net worth',
    'nw.both': 'Nico and Cri\'s total net worth',
    'nw.wrongNumber': 'Check the fields in red.',
    'nw.cancel': 'Cancel',
    'nw.save': 'Save',
  },
});
