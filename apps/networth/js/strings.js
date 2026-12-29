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
    'nw.items': 'Voci',                  // name of the lines card (screen readers)
    'nw.total': 'Patrimonio netto',      // the total at the bottom
    // The 4 categories (docs/networth.md §3.3); keys = the database values.
    'nw.cat.immobili': 'Immobili',
    'nw.cat.banche': 'Liquidità',        // shown as Liquidità; the database value stays "banche"
    'nw.cat.portafoglio': 'Portafoglio',
    'nw.cat.previdenza': 'Previdenza',
    'nw.cat.other': 'Non suddiviso',      // chart: the part of a month whose category isn't known
    'nw.categories': 'Categorie',         // title of the Categories card
    // The Total card (the chart, js/chart.js)
    'nw.range': 'Periodo del grafico',   // screen readers: the range pills
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1A',
    'nw.range24': '2A',
    'nw.range36': '3A',
    'nw.range60': '5A',
    'nw.rangeAll': 'Max',
    // The item form (js/item-form.js)
    'nw.amount': 'Importo (€)',
    'nw.amountInvalid': 'Inserisci un numero, es. 1234,56 o -70000.',
    'nw.save': 'Salva',
    'nw.cancel': 'Annulla',
  },
  en: {
    'nw.items': 'Items',
    'nw.total': 'Net worth',
    'nw.cat.immobili': 'Real estate',
    'nw.cat.banche': 'Liquidity',
    'nw.cat.portafoglio': 'Portfolio',
    'nw.cat.previdenza': 'Retirement',
    'nw.cat.other': 'Not split',
    'nw.categories': 'Categories',
    'nw.range': 'Chart period',
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1Y',
    'nw.range24': '2Y',
    'nw.range36': '3Y',
    'nw.range60': '5Y',
    'nw.rangeAll': 'Max',
    'nw.amount': 'Amount (€)',
    'nw.amountInvalid': 'Enter a number, e.g. 1234.56 or -70000.',
    'nw.save': 'Save',
    'nw.cancel': 'Cancel',
  },
});
