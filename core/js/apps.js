/*
 * =============================================================================
 * core/js/apps.js — the list of apps inside 00
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   One entry per app (functionality) of 00. This list is used to:
 *     - decide where to go after login: the FIRST app in this list that you
 *       have access to is the "landing app" (SPEC.md §3.1);
 *     - build the ☰ menu (core/js/ui.js), in this order.
 *
 * WHO USES IT
 *   core/js/supabase.js (which apps you may use, where to land) and
 *   core/js/ui.js (the ☰ menu).
 *
 * HOW TO ADD AN APP (SPEC.md §9)
 *   Add one object to the list below. To change the landing app, move another
 *   app to the top of the list.
 *
 * Each entry has:
 *   id    — the app's id. Must be exactly the same text used in the database
 *           (the "app" column of app_access, and has_app('...') in its SQL).
 *   name  — the name shown in the menu, in Italian (it) and English (en).
 *   icon  — a Bootstrap Icons class name (see https://icons.getbootstrap.com),
 *           or a class of our own from core/css/base.css (e.g. icon-franc).
 *   path  — where the app's page is, relative to the root folder of 00.
 *   group — the part of the ☰ menu it is in: 'utilities' (Utilities / Strumenti)
 *           or 'finance' (Finance / Finanze). To move an app to the other part,
 *           change this word. The titles are in core/js/i18n.js.
 * =============================================================================
 */

export const APPS = [
  {
    id: 'calendar',
    name: { it: 'Calendario', en: 'Calendar' },
    icon: 'bi-calendar3',
    path: 'apps/calendar/',
    group: 'utilities',
  },
  {
    // The shopping list. Its id stays 'lists' (the database uses that id).
    id: 'lists',
    name: { it: 'Spesa', en: 'Shopping' },
    icon: 'bi-cart2',   // an outlined shopping cart (Bootstrap Icons)
    path: 'apps/lists/',
    group: 'utilities',
  },
  {
    // Weight tracker (docs/weight.md). Shown in the menu only to people with a
    // ('weight') row in app_access.
    id: 'weight',
    name: { it: 'Peso', en: 'Weight' },
    icon: 'bi-speedometer2',   // a dial, like the one of a scale (Bootstrap Icons)
    path: 'apps/weight/',
    group: 'utilities',
  },
  {
    // Net worth tracker (docs/networth.md). Shown in the menu only to people
    // with a ('networth') row in app_access.
    id: 'networth',
    name: { it: 'Patrimonio', en: 'Net worth' },
    icon: 'bi-graph-up',   // a rising line chart (Bootstrap Icons)
    path: 'apps/networth/',
    group: 'finance',
  },
  {
    // CHF-EUR (docs/chfeur.md). Shown in the menu only to people with a
    // ('chfeur') row in app_access.
    id: 'chfeur',
    name: { it: 'CHF-EUR', en: 'CHF-EUR' },
    icon: 'icon-franc',   // the Swiss franc sign: our own picture, icons/franc.svg (.icon-franc in core/css/base.css)
    path: 'apps/chfeur/',
    group: 'finance',
  },
];
