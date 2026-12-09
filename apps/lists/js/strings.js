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
    'lst.comingSoon': 'In arrivo.',     // text of the empty lists (To do, Regali)
    'lst.filter': 'Filtro casa',        // screen readers: the Tutti / VA / BO buttons
    'lst.all': 'Tutti',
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
    'lst.emojiOne': 'Inserisci una sola emoji, o lascia vuoto.',
    'lst.save': 'Salva',
    'lst.cancel': 'Annulla',
    'lst.delete': 'Elimina',
    'lst.confirmDelete': 'Eliminare questo elemento?',
    'lst.yesDelete': 'Sì, elimina',
    'lst.itemGone': 'Questo elemento non esiste più.', // the other person deleted it meanwhile
    // The ⋮ menu and the groups form (js/groups-form.js)
    'lst.more': 'Altro',                  // screen readers: the ⋮ button
    'lst.groups': 'Gruppi',
    'lst.color': 'Colore',
    'lst.moveUp': 'Sposta su',
    'lst.moveDown': 'Sposta giù',
    'lst.newGroup': 'Nuovo gruppo',
    'lst.add': 'Aggiungi',
    'lst.confirmDeleteGroup': 'Eliminare il gruppo «{name}»? I suoi elementi restano, senza gruppo.',
    'lst.groupExists': 'Esiste già un gruppo con questo nome.',
    'lst.groupGone': 'Questo gruppo non esiste più.',
  },
  en: {
    'lst.comingSoon': 'Coming soon.',
    'lst.filter': 'House filter',
    'lst.all': 'All',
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
    'lst.emojiOne': 'Enter exactly one emoji, or leave it empty.',
    'lst.save': 'Save',
    'lst.cancel': 'Cancel',
    'lst.delete': 'Delete',
    'lst.confirmDelete': 'Delete this item?',
    'lst.yesDelete': 'Yes, delete',
    'lst.itemGone': 'This item no longer exists.',
    'lst.more': 'More',
    'lst.groups': 'Groups',
    'lst.color': 'Colour',
    'lst.moveUp': 'Move up',
    'lst.moveDown': 'Move down',
    'lst.newGroup': 'New group',
    'lst.add': 'Add',
    'lst.confirmDeleteGroup': 'Delete the group “{name}”? Its items stay, without a group.',
    'lst.groupExists': 'A group with this name already exists.',
    'lst.groupGone': 'This group no longer exists.',
  },
});
