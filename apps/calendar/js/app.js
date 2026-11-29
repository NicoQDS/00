/*
 * =============================================================================
 * apps/calendar/js/app.js — the logic of the calendar page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Everything that happens on the calendar page (docs/calendar.md).
 *   FOR NOW (stage 1) it only:
 *     1. checks you're logged in and allowed to use the calendar
 *        (otherwise you're sent elsewhere, see requirePage() in core/js/supabase.js);
 *     2. shows the page title, your email and a Logout button.
 *
 * WHO USES IT
 *   Loaded by apps/calendar/index.html. Uses the shared files in core/js/.
 * =============================================================================
 */

import { requirePage, logOut } from '../../../core/js/supabase.js';
import { lang, applyTranslations } from '../../../core/js/i18n.js';
import { showView } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import './strings.js'; // adds the calendar's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database.
const APP_ID = 'calendar';

/*
 * start() — runs once when the page opens.
 */
async function start() {
  // 1. Texts in the chosen language, and the title from the app list.
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.getElementById('page-title').textContent = app.name[lang];
  document.title = `${app.name[lang]} · 00`;

  // 2. The access check. If you may not be here, the browser moves to another
  //    page and the lines below never run.
  const { session } = await requirePage(APP_ID);

  // 3. Show who's logged in, and make the Logout button work.
  document.getElementById('user-email').textContent = session.user.email;
  document.getElementById('logout-button').addEventListener('click', logOut);
  showView('view-ready');
}

start();
