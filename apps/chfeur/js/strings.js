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
    'ce.rate': 'Cambio CHF-EUR', // screen readers: the card's title
    'ce.rateDay': 'Cambio del', // screen readers: the date badge
    'ce.rateMissing': 'Cambio non raggiungibile. Riprova più tardi.',
    'ce.chart.eur': 'Valore di 1 CHF in euro', // screen readers: the chart
    'ce.chart.chf': 'Valore di 1 EUR in franchi',
    'ce.swap': 'Scambia EUR e CHF', // screen readers: the ⇄ in the bottom bar
    'ce.range': 'Periodo del grafico', // screen readers: the range pills
    'ce.range6': '6M', // months; the next ones: years
    'ce.range12': '1A',
    'ce.range24': '2A',
    'ce.range36': '3A',
    'ce.range60': '5A',
    'ce.rangeAll': 'Max',
  },
  en: {
    'ce.add': 'Add',
    'ce.rate': 'CHF-EUR exchange rate',
    'ce.rateDay': 'Rate of',
    'ce.rateMissing': "Can't reach the exchange rate. Try again later.",
    'ce.chart.eur': 'Value of 1 CHF in euros',
    'ce.chart.chf': 'Value of 1 EUR in francs',
    'ce.swap': 'Swap EUR and CHF',
    'ce.range': 'Chart period',
    'ce.range6': '6M',
    'ce.range12': '1Y',
    'ce.range24': '2Y',
    'ce.range36': '3Y',
    'ce.range60': '5Y',
    'ce.rangeAll': 'Max',
  },
});
