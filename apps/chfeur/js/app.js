/*
 * =============================================================================
 * apps/chfeur/js/app.js — the logic of the CHF-EUR page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Runs when apps/chfeur/index.html opens. It:
 *     1. writes the texts and the title;
 *     2. checks you may use the app (login + access);
 *     3. builds the ☰ menu;
 *     4. gives the page the colours of who is logged in;
 *     5. shows the two bars.
 *   The page has no content yet, and the + in the top bar does nothing.
 *   Spec: docs/chfeur.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, retry,
 *     toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/strings.js for this app's texts.
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations } from '../../../core/js/i18n.js';
import { showView, renderMenu, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { loadMyPerson } from './db.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database (app_access).
const APP_ID = 'chfeur';

/*
 * start() — runs once when the page opens (see the list at the top).
 */
async function start() {
  // 1. Texts in the chosen language; the title is the app's name
  //    ("CHF-EUR", from core/js/apps.js).
  applyTranslations();
  const app = APPS.find((a) => a.id === APP_ID);
  document.title = `${app.name[lang]} · 00`;
  document.getElementById('page-title').textContent = app.name[lang];

  // 2. The access check (moves to another page if you may not be here).
  const { apps } = await requirePage(APP_ID);

  // 3. The ☰ menu, with a ✓ on this app.
  renderMenu(APP_ID, apps);

  // 4. Nico gets his own main colours, as in the other apps (core/js/ui.js).
  //    With no connection, withRetry() shows the banner and keeps trying.
  try {
    setPerson(await withRetry(loadMyPerson));
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Show the bars and the page instead of the loading circle, all at once.
  document.getElementById('ce-header').hidden = false;
  document.getElementById('ce-bottom-bar').hidden = false;
  showView('view-ready');
}

start();
