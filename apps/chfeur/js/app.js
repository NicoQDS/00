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
 *     5. shows the two bars and the Exchange rate card: what 1 CHF and 1 EUR are
 *        worth, and the chart with its range pills (6M … Max).
 *   The + in the top bar does nothing for now.
 *   Spec: docs/chfeur.md.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/supabase.js (requirePage), core/js/ui.js (menu, views, retry,
 *     toasts), core/js/i18n.js (texts), core/js/apps.js (app name).
 *   - js/db.js for the database, js/rates.js for the exchange rate (from the
 *     European Central Bank), js/chart.js for the chart, js/strings.js for this
 *     app's texts. monthsBefore() comes from Patrimonio (apps/networth/js/values.js).
 * =============================================================================
 */

import { requirePage } from '../../../core/js/supabase.js';
import { lang, t, applyTranslations, formatDate } from '../../../core/js/i18n.js';
import { showView, renderMenu, el, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { monthsBefore } from '../../networth/js/values.js';
import { loadMyPerson } from './db.js';
import { loadRates } from './rates.js';
import { drawRateChart } from './chart.js';
import './strings.js'; // adds this app's texts (runs that file once)

// This app's id, exactly as in core/js/apps.js and in the database (app_access).
const APP_ID = 'chfeur';

// Every daily rate, oldest first (js/rates.js). Filled in by start(); it stays
// empty when the European Central Bank can't be reached.
let rates = [];

// The chart's range: how many months, '6' … '60', or 'all' (since 1999).
// To change the one chosen at first, change it here and move aria-pressed="true"
// in index.html.
let range = '12';

// A rate the Italian way, always 4 decimals: "1,0753".
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/*
 * showValue(id, currency, value) — writes one of the two values at the top of the
 * card, e.g. "€ 1,0753", with the last two decimals smaller (chfeur.css).
 */
function showValue(id, currency, value) {
  const text = RATE.format(value);
  document.getElementById(id).replaceChildren(
    `${currency} ${text.slice(0, -2)}`,
    el('span', { className: 'ce-value-small', textContent: text.slice(-2) }),
  );
}

/*
 * drawChart(startedAt) — (re)draws the chart for the chosen range, counted back
 * from the newest rate. startedAt = when its animation started; left out = none.
 */
function drawChart(startedAt) {
  const first = range === 'all' ? '' : monthsBefore(rates.at(-1).day, Number(range));
  drawRateChart(document.getElementById('ce-chart'), rates.filter(({ day }) => day >= first), startedAt);
}

/*
 * showCard() — fills the Exchange rate card and connects its taps: a range pill
 * changes the chart's range; when the window changes size (e.g. the phone is
 * turned) the chart is redrawn. Without rates: only a message.
 * Called once, when the page is visible (the chart needs to know its width).
 */
function showCard() {
  const missing = rates.length === 0;
  document.getElementById('ce-error').hidden = !missing;
  document.getElementById('ce-content').hidden = missing;
  if (missing) return;

  const { day, chfInEur, eurInChf } = rates.at(-1);
  showValue('ce-chf', '€', chfInEur);
  showValue('ce-eur', 'CHF', eurInChf);
  document.getElementById('ce-day').textContent = formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' });
  drawChart(performance.now());

  const pills = [...document.querySelectorAll('.nw-pill')];
  for (const pill of pills) {
    pill.addEventListener('click', () => {
      range = pill.dataset.range;
      for (const p of pills) p.setAttribute('aria-pressed', String(p === pill));
      drawChart(performance.now());
    });
  }
  window.addEventListener('resize', () => drawChart());
}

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

  // 4. Load who is logged in and the exchange rates, at the same time.
  //    With no connection, withRetry() shows the banner and keeps trying. If only
  //    the European Central Bank doesn't answer, the page opens without rates.
  try {
    const [me, allRates] = await withRetry(() => Promise.all([loadMyPerson(), loadRates().catch(() => [])]));
    rates = allRates;
    // Nico gets his own main colours, as in the other apps (core/js/ui.js).
    setPerson(me);
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Show the bars and the page instead of the loading circle, all at once,
  //    then fill the card.
  document.getElementById('ce-header').hidden = false;
  document.getElementById('ce-bottom-bar').hidden = false;
  showView('view-ready');
  showCard();
}

start();
