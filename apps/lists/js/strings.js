/*
 * =============================================================================
 * apps/lists/js/strings.js — the Liste app's own texts (Italian / English)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Texts used only by the Liste app. They're added to the shared texts of
 *   core/js/i18n.js, so the code reads them with t('lst.…').
 *   All keys start with "lst." so they never clash with other apps' texts.
 *
 * WHO USES IT
 *   apps/lists/js/app.js imports this file once, at the start.
 *
 * HOW TO CHANGE A TEXT
 *   Edit it below, in both languages.
 * =============================================================================
 */

import { addStrings } from '../../../core/js/i18n.js';

addStrings({
  it: {
    'lst.filter': 'Filtro casa',        // screen readers: the Tutti / VA / BO buttons
    'lst.all': 'Tutti',
    'lst.search': 'Cerca',
    'lst.more': 'Altre opzioni',        // screen readers: the ⋮ menu button in the top bar
    'lst.alphabet': 'Ordine alfabetico', // screen readers: the A-Z switch in the bottom bar
    'lst.closeSearch': 'Chiudi ricerca', // screen readers: the ✕ next to the search field
    'lst.clearGroup': 'Mostra tutti i gruppi', // screen readers: the ✕ group chip
    'lst.quantity': 'Quantità',
    'lst.empty': 'Nessun elemento.',
    // The item form (js/item-form.js)
    'lst.newItem': 'Nuovo elemento',      // form title when adding; also the + button for screen readers
    'lst.editItem': 'Modifica elemento',  // form title when changing
    'lst.emoji': 'Emoji',
    'lst.name': 'Nome',
    'lst.description': 'Descrizione',
    'lst.group': 'Gruppo',
    'lst.noGroup': 'Nessun gruppo',
    'lst.nameRequired': 'Inserisci un nome.',
    'lst.emojiOne': 'Inserisci una sola emoji (vuoto = ⚪).',
    'lst.save': 'Salva',
    'lst.cancel': 'Annulla',
    'lst.delete': 'Elimina',
    'lst.confirmDelete': 'Eliminare questo elemento?',
    'lst.yesDelete': 'Sì, elimina',
    'lst.itemGone': 'Questo elemento non esiste più.', // the other person deleted it meanwhile
    // The groups form (js/groups-form.js); 'lst.groups' is also its name in the ⋮ menu
    'lst.groups': 'Gruppi',
    'lst.color': 'Colore',
    'lst.darkText': 'Testo grigio scuro', // screen readers: the "A" button
    'lst.newGroup': 'Nuovo gruppo',
    'lst.add': 'Aggiungi',
    'lst.confirmDeleteGroup': 'Eliminare il gruppo «{name}»? I suoi elementi restano, senza gruppo.',
    'lst.groupExists': 'Esiste già un gruppo con questo nome.',
    'lst.groupGone': 'Questo gruppo non esiste più.',
  },
  en: {
    'lst.filter': 'House filter',
    'lst.all': 'All',
    'lst.search': 'Search',
    'lst.more': 'More options',
    'lst.alphabet': 'Alphabetical order',
    'lst.closeSearch': 'Close search',
    'lst.clearGroup': 'Show all groups',
    'lst.quantity': 'Quantity',
    'lst.empty': 'No items.',
    'lst.newItem': 'New item',
    'lst.editItem': 'Edit item',
    'lst.emoji': 'Emoji',
    'lst.name': 'Name',
    'lst.description': 'Description',
    'lst.group': 'Group',
    'lst.noGroup': 'No group',
    'lst.nameRequired': 'Enter a name.',
    'lst.emojiOne': 'Enter only one emoji (empty = ⚪).',
    'lst.save': 'Save',
    'lst.cancel': 'Cancel',
    'lst.delete': 'Delete',
    'lst.confirmDelete': 'Delete this item?',
    'lst.yesDelete': 'Yes, delete',
    'lst.itemGone': 'This item no longer exists.',
    'lst.groups': 'Groups',
    'lst.color': 'Colour',
    'lst.darkText': 'Dark grey text',
    'lst.newGroup': 'New group',
    'lst.add': 'Add',
    'lst.confirmDeleteGroup': 'Delete the group “{name}”? Its items stay, without a group.',
    'lst.groupExists': 'A group with this name already exists.',
    'lst.groupGone': 'This group no longer exists.',
  },
});
