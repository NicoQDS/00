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
 *   icon  — a Bootstrap Icons class name (see https://icons.getbootstrap.com).
 *   path  — where the app's page is, relative to the root folder of 00.
 *   pages — (optional) the app's sub-pages, shown in the ☰ menu indented under
 *           the app's name, which then is a heading instead of a link. Each
 *           has an id, a name (it / en) and a path (here the same page with
 *           "?list=..." at the end, which tells the page what to show).
 * =============================================================================
 */

export const APPS = [
  {
    id: 'calendar',
    name: { it: 'Calendario', en: 'Calendar' },
    icon: 'bi-calendar3',
    path: 'apps/calendar/',
  },
  {
    id: 'lists',
    name: { it: 'Liste', en: 'Lists' },
    icon: 'bi-list-check',
    path: 'apps/lists/',
    pages: [
      { id: 'shopping', name: { it: 'Spesa', en: 'Shopping' }, path: 'apps/lists/?list=shopping' },
      { id: 'todo', name: { it: 'To do', en: 'To do' }, path: 'apps/lists/?list=todo' },
      { id: 'gifts', name: { it: 'Regali', en: 'Gifts' }, path: 'apps/lists/?list=gifts' },
    ],
  },
];
