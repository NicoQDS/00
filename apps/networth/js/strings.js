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
    'nw.subtotal': 'Totale',             // the subtotal of one category
    'nw.info': 'info',                   // small grey tag on lines that count 0%
    'nw.empty': 'Nessuna voce.',
    // The 4 categories (docs/networth.md §3.3); keys = the database values.
    'nw.cat.immobili': 'Immobili',
    'nw.cat.banche': 'Banche',
    'nw.cat.portafoglio': 'Portafoglio',
    'nw.cat.previdenza': 'Previdenza',
    'nw.cat.other': 'Non suddiviso',      // chart: the part of a month whose category isn't known
    'nw.categories': 'Categorie',         // title of the Categories card
    // The Storico card, ⋮ → Salva mese and the month form (js/month-form.js)
    'nw.history': 'Storico',
    'nw.more': 'Altro',                   // screen readers: the ⋮ button
    'nw.saveMonth': 'Salva mese',
    'nw.monthSaved': '{month} salvato.',
    'nw.monthExists': '{month} è già salvato. Sovrascriverlo con i valori di oggi?',
    'nw.overwrite': 'Sovrascrivi',
    'nw.confirmDeleteMonth': 'Eliminare questo mese?',
    'nw.monthGone': 'Questo mese non esiste più.',
    // The Total card (the chart, js/chart.js)
    'nw.range': 'Periodo del grafico',   // screen readers: the range pills
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1A',
    'nw.range24': '2A',
    'nw.range36': '3A',
    'nw.range60': '5A',
    'nw.rangeAll': 'Max',
    'nw.noMonths': 'Nessun mese salvato.',
    // The item form (js/item-form.js)
    'nw.newItem': 'Nuova voce',          // form title when adding; also the + button for screen readers
    'nw.editItem': 'Modifica voce',      // form title when changing
    'nw.name': 'Nome',
    'nw.category': 'Categoria',
    'nw.amount': 'Importo (€)',
    'nw.share': 'Conta',
    'nw.shareInfo': 'info (0%)',
    'nw.note': 'Nota',
    'nw.nameRequired': 'Inserisci un nome.',
    'nw.amountInvalid': 'Inserisci un numero, es. 1234,56 o -70000.',
    'nw.save': 'Salva',
    'nw.cancel': 'Annulla',
    'nw.delete': 'Elimina',
    'nw.confirmDelete': 'Eliminare questa voce?',
    'nw.yesDelete': 'Sì, elimina',
    'nw.itemGone': 'Questa voce non esiste più.', // the other person deleted it meanwhile
  },
  en: {
    'nw.items': 'Items',
    'nw.total': 'Net worth',
    'nw.subtotal': 'Total',
    'nw.info': 'info',
    'nw.empty': 'No items.',
    'nw.cat.immobili': 'Real estate',
    'nw.cat.banche': 'Banks',
    'nw.cat.portafoglio': 'Portfolio',
    'nw.cat.previdenza': 'Retirement',
    'nw.cat.other': 'Not split',
    'nw.categories': 'Categories',
    'nw.history': 'History',
    'nw.more': 'More',
    'nw.saveMonth': 'Save month',
    'nw.monthSaved': '{month} saved.',
    'nw.monthExists': '{month} is already saved. Replace it with today’s values?',
    'nw.overwrite': 'Replace',
    'nw.confirmDeleteMonth': 'Delete this month?',
    'nw.monthGone': 'This month no longer exists.',
    'nw.range': 'Chart period',
    'nw.range6': '6M',                   // months; the next ones: years
    'nw.range12': '1Y',
    'nw.range24': '2Y',
    'nw.range36': '3Y',
    'nw.range60': '5Y',
    'nw.rangeAll': 'Max',
    'nw.noMonths': 'No saved months.',
    'nw.newItem': 'New item',
    'nw.editItem': 'Edit item',
    'nw.name': 'Name',
    'nw.category': 'Category',
    'nw.amount': 'Amount (€)',
    'nw.share': 'Counts',
    'nw.shareInfo': 'info (0%)',
    'nw.note': 'Note',
    'nw.nameRequired': 'Enter a name.',
    'nw.amountInvalid': 'Enter a number, e.g. 1234.56 or -70000.',
    'nw.save': 'Save',
    'nw.cancel': 'Cancel',
    'nw.delete': 'Delete',
    'nw.confirmDelete': 'Delete this item?',
    'nw.yesDelete': 'Yes, delete',
    'nw.itemGone': 'This item no longer exists.',
  },
});
