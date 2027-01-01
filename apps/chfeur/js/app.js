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
 *        worth, and the chart with its range pills (6M … Max). The ⇄ in the
 *        bottom bar swaps the big currency and the small one;
 *        It also colours the circle after the title;
 *     6. shows the Conversion card (js/convert.js);
 *     7. shows the Conversions card and the + of the top bar (js/conversions.js).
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
import { lang, t, applyTranslations } from '../../../core/js/i18n.js';
import { showView, renderMenu, withRetry, showToast, setPerson } from '../../../core/js/ui.js';
import { APPS } from '../../../core/js/apps.js';
import { monthsBefore } from '../../networth/js/values.js';
import { loadMyPerson, loadProviders, loadConversions, START_PROVIDERS } from './db.js';
import { loadRates, signalOf, VALUES } from './rates.js';
import { drawRateChart } from './chart.js';
import { showConvertCard } from './convert.js';
import { showConversions } from './conversions.js';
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

// The main currency, big and in the chart: 'eur' (1 CHF in euros) or 'chf' (1 EUR
// in francs). start() sets the one each person starts with; the ⇄ button swaps it.
let main = 'eur';

// The conversions done (js/db.js), for the Conversions card and the vertical lines
// in the chart. Filled in by start(); null until supabase/chfeur.sql has been run.
let conversions = null;

// Draws the Conversions card again after ⇄ (its rates follow the main currency).
// Set by start(); until then, and without that card, it does nothing.
let redrawConversions = () => {};

// A rate the Italian way, always 4 decimals: "1,0753".
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/*
 * showValues() — writes the newest rate at the top of the card: the value in the
 * main currency big, then the other one small, e.g. "€ 1,0753  CHF 0,9300".
 */
function showValues() {
  const order = { big: main, small: main === 'eur' ? 'chf' : 'eur' };
  for (const [size, currency] of Object.entries(order)) {
    const { name, sign, field } = VALUES[currency];
    document.getElementById(`ce-${size}-name`).textContent = name;
    document.getElementById(`ce-${size}`).textContent = `${sign} ${RATE.format(rates.at(-1)[field])}`;
  }
}

/*
 * drawChart(startedAt) — (re)draws the chart for the chosen range, counted back
 * from the newest rate. startedAt = when its animation started; left out = none.
 */
function drawChart(startedAt) {
  const first = range === 'all' ? '' : monthsBefore(rates.at(-1).day, Number(range));
  const doneDays = new Set((conversions ?? []).map(({ day }) => day));
  drawRateChart(document.getElementById('ce-chart'), rates.filter(({ day }) => day >= first), main, doneDays, startedAt);
}

/*
 * showSignal() — colours the circle after the title: grey, yellow or green (rates.js,
 * signalOf). It's always about francs into euros: ⇄ doesn't change it. Screen readers
 * read the percentage. Called once, by showCard().
 */
function showSignal() {
  const { percent, level } = signalOf(rates);
  const circle = document.getElementById('ce-signal');
  circle.dataset.level = level;
  circle.setAttribute('aria-label', t('ce.signal').replace('{percent}', String(Math.round(percent))));
  circle.hidden = false;
}

/*
 * showCard() — fills the Exchange rate card and connects its taps: a range pill
 * changes the chart's range, ⇄ swaps the two currencies; when the window changes size (e.g. the phone is
 * turned) the chart is redrawn. Without rates: only a message, no ⇄ and no circle.
 * Called once, when the page is visible (the chart needs to know its width).
 */
function showCard() {
  const missing = rates.length === 0;
  document.getElementById('ce-error').hidden = !missing;
  document.getElementById('ce-content').hidden = missing;
  if (missing) return;
  showSignal();

  showValues();
  drawChart(performance.now());

  // ⇄: the other currency becomes the main one.
  const swapButton = document.getElementById('btn-swap');
  swapButton.hidden = false;
  swapButton.addEventListener('click', () => {
    main = main === 'eur' ? 'chf' : 'eur';
    showValues();
    drawChart(performance.now());
    redrawConversions();
  });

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

  // 4. Load who is logged in, the exchange rates, the providers and the conversions
  //    done, at the same time. The last two stay null until supabase/chfeur.sql has been run.
  //    With no connection, withRetry() shows the banner and keeps trying. If only
  //    the European Central Bank doesn't answer, the page opens without rates.
  let providers = null;
  try {
    const [me, allRates, savedProviders, savedConversions] = await withRetry(() =>
      Promise.all([loadMyPerson(), loadRates().catch(() => []), loadProviders(), loadConversions()]));
    rates = allRates;
    providers = savedProviders;
    conversions = savedConversions;
    // Nico gets his own main colours, as in the other apps (core/js/ui.js).
    setPerson(me);
    // Cri starts with the francs big, Nico with the euros. It follows who is logged
    // in, not the colours chosen in the menu. To change it, change this line.
    main = me === 'cri' ? 'chf' : 'eur';
  } catch {
    // Not a connection problem (e.g. the database refused): say so.
    showToast(t('errGeneric'), { danger: true });
  }

  // 5. Show the bars and the page instead of the loading circle, all at once,
  //    then fill the cards. Without rates there's nothing to convert.
  document.getElementById('ce-header').hidden = false;
  document.getElementById('ce-bottom-bar').hidden = false;
  showView('view-ready');
  showCard();
  if (rates.length > 0) {
    showConvertCard({
      rate: rates.at(-1).chfInEur,
      providers: providers ?? START_PROVIDERS,
      canEdit: providers !== null,
      onProviders: (changed) => { providers = changed; },
    });
  }
  if (conversions) {
    redrawConversions = showConversions({
      conversions,
      getProviders: () => providers ?? START_PROVIDERS,
      getMain: () => main,
      onChanged: (changed) => {
        conversions = changed;
        if (rates.length > 0) drawChart();
      },
    });
  }
}

start();
