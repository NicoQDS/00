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
    'ce.add': 'Aggiungi conversione', // screen readers: the + in the top bar
    // Screen readers: the circle after the rate ({percent} = a number).
    'ce.signal': 'Da CHF a EUR: cambio al {percent}% tra il minimo e il massimo dell\'ultimo anno',
    'ce.signalGreen': 'CHF-EUR verde', // the notification in the calendar
    'ce.signalGreenDetail': 'Cambio favorevole', // its second line
    'ce.open': 'Apri', // its button
    'ce.signalLimits': 'Limiti del segnale', // the window; screen readers: its button
    'ce.signalNow': 'Il cambio di oggi è al {percent}%.',
    'ce.signalHelp': '0% = il minimo degli ultimi 12 mesi, 100% = il massimo. Sotto il limite giallo il cerchio è grigio.',
    'ce.yellowFrom': 'Giallo da',
    'ce.greenAbove': 'Verde sopra',
    'ce.wrongLimits': 'I limiti vanno da 0 a 100, e il giallo non può superare il verde.',
    'ce.rate': 'Cambio CHF-EUR', // screen readers: the card's title
    'ce.rateMissing': 'Cambio non raggiungibile. Riprova più tardi.',
    'ce.chart.eur': 'Valore di 1 CHF in euro', // screen readers: the chart
    'ce.chart.chf': 'Valore di 1 EUR in franchi',
    'ce.swap': 'Scambia EUR e CHF', // screen readers: the ⇄ in the bottom bar
    'ce.convert': 'Conversione da CHF a EUR', // screen readers: the second card's title
    'ce.amount': 'Importo in CHF', // screen readers: the amount field
    'ce.providers': 'Chi converte', // the providers window; screen readers: the labels icon
    'ce.name': 'Nome',
    'ce.fee': 'Commissione in punti base',
    'ce.feeHelp': '1 bp (punto base) = 0,01%. Quindi 40 bp = 0,40%.',
    'ce.newProvider': 'Nuovo',
    'ce.addProvider': 'Aggiungi',
    'ce.delete': 'Elimina',
    'ce.confirmDelete': 'Eliminare «{name}»?',
    'ce.yesDelete': 'Sì, elimina',
    'ce.cancel': 'Annulla',
    'ce.providerExists': 'Questo nome esiste già.',
    'ce.providerGone': 'Questa voce non esiste più.',
    'ce.history': 'Storico', // the title above the third card
    'ce.noConversions': 'Nessuna conversione. Tocca + per aggiungerne una.',
    'ce.newConversion': 'Nuova conversione', // the form's title
    'ce.editConversion': 'Modifica conversione',
    'ce.amountEur': 'Importo in EUR',
    'ce.date': 'Data',
    'ce.provider': 'Chi converte',
    'ce.amountShort': 'Importo', // the list's headings
    'ce.feeShort': 'Comm.',
    'ce.rateShort': 'Cambio',
    'ce.save': 'Salva',
    'ce.confirmDeleteConversion': 'Eliminare questa conversione? Non si può annullare.',
    'ce.wrongFields': 'Controlla i campi in rosso.',
    'ce.conversionGone': 'Questa conversione non esiste più.',
    'ce.range': 'Periodo del grafico', // screen readers: the range pills
    'ce.range6': '6M', // months; the next ones: years
    'ce.range12': '1A',
    'ce.range24': '2A',
    'ce.range36': '3A',
    'ce.range60': '5A',
    'ce.rangeAll': 'Max',
  },
  en: {
    'ce.add': 'Add conversion',
    'ce.signal': 'From CHF to EUR: rate at {percent}% between the last year\'s lowest and highest',
    'ce.signalGreen': 'CHF-EUR is green',
    'ce.signalGreenDetail': 'Favourable rate',
    'ce.open': 'Open',
    'ce.signalLimits': 'Signal limits',
    'ce.signalNow': "Today's rate is at {percent}%.",
    'ce.signalHelp': '0% = the lowest of the last 12 months, 100% = the highest. Below the yellow limit the circle is grey.',
    'ce.yellowFrom': 'Yellow from',
    'ce.greenAbove': 'Green above',
    'ce.wrongLimits': "The limits go from 0 to 100, and yellow can't be above green.",
    'ce.rate': 'CHF-EUR exchange rate',
    'ce.rateMissing': "Can't reach the exchange rate. Try again later.",
    'ce.chart.eur': 'Value of 1 CHF in euros',
    'ce.chart.chf': 'Value of 1 EUR in francs',
    'ce.swap': 'Swap EUR and CHF',
    'ce.convert': 'Conversion from CHF to EUR',
    'ce.amount': 'Amount in CHF',
    'ce.providers': 'Conversion providers',
    'ce.name': 'Name',
    'ce.fee': 'Fee in basis points',
    'ce.feeHelp': '1 bp (basis point) = 0.01%. So 40 bp = 0.40%.',
    'ce.newProvider': 'New provider',
    'ce.addProvider': 'Add',
    'ce.delete': 'Delete',
    'ce.confirmDelete': 'Delete “{name}”?',
    'ce.yesDelete': 'Yes, delete',
    'ce.cancel': 'Cancel',
    'ce.providerExists': 'This name already exists.',
    'ce.providerGone': 'This provider no longer exists.',
    'ce.history': 'History',
    'ce.noConversions': 'No conversions yet. Tap + to add one.',
    'ce.newConversion': 'New conversion',
    'ce.editConversion': 'Edit conversion',
    'ce.amountEur': 'Amount in EUR',
    'ce.date': 'Date',
    'ce.provider': 'Provider',
    'ce.amountShort': 'Amount',
    'ce.feeShort': 'Fee',
    'ce.rateShort': 'Rate',
    'ce.save': 'Save',
    'ce.confirmDeleteConversion': "Delete this conversion? This can't be undone.",
    'ce.wrongFields': 'Check the fields in red.',
    'ce.conversionGone': 'This conversion no longer exists.',
    'ce.range': 'Chart period',
    'ce.range6': '6M',
    'ce.range12': '1Y',
    'ce.range24': '2Y',
    'ce.range36': '3Y',
    'ce.range60': '5Y',
    'ce.rangeAll': 'Max',
  },
});
