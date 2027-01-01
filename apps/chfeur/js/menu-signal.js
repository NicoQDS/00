/*
 * =============================================================================
 * apps/chfeur/js/menu-signal.js — the signal outside the CHF-EUR page
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The signal (docs/chfeur.md §3.5) in two more places:
 *     - in the ☰ menu of every page, the circle after the name CHF-EUR, only when
 *       it's yellow or green;
 *     - in the calendar, for Cri, a message when it's green.
 *   Both are extras: if the rate can't be read, nothing is shown and no error.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   - core/js/ui.js (renderMenu) loads this file and calls startMenuSignal(), only
 *     for people who may use CHF-EUR.
 *   - On the CHF-EUR page the rates are already there: js/signal.js calls
 *     paintMenuSignal() itself.
 *   - apps/calendar/js/app.js calls notifyWhenGreen().
 *   - The maths is signalOf() in rates.js; the circle's look is in core/css/base.css.
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { el, showNotice } from '../../../core/js/ui.js';
import { appUrl } from '../../../core/js/supabase.js';
import { APPS } from '../../../core/js/apps.js';
import { monthsBefore } from '../../networth/js/values.js';
import { loadRates, signalOf, START_LIMITS } from './rates.js';
import { loadLimits } from './db.js';
import './strings.js'; // adds CHF-EUR's texts to the page

// The phone app can stay open for days. Coming back to it after this long (in
// milliseconds: 5 minutes) counts as opening it again. To change it, change the 5.
const AWAY = 5 * 60 * 1000;

let latest = null;   // the newest signal, on its way: a promise of { percent, level } or null
let notify = false;  // true once notifyWhenGreen() was called
let message = null;  // the message on the screen now, if any

/*
 * check() — reads the last year's rates and the limits, and redraws the circle.
 */
function check() {
  // 13 months: a year before the newest rate, which may be some days old.
  latest = Promise.all([loadRates(monthsBefore(today(), 13)), loadLimits()])
    .then(([rates, limits]) => signalOf(rates, limits ?? START_LIMITS))
    .catch(() => null);
  latest.then(paintMenuSignal);
  if (notify) tell();
}

/*
 * startMenuSignal() — checks the signal now, and again each time the app comes back
 * to the screen after a while. Calling it twice does nothing more.
 */
export function startMenuSignal() {
  if (latest) return;
  check();
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (Date.now() - hiddenAt >= AWAY) check();
  });
}

/*
 * paintMenuSignal(signal) — draws the circle after CHF-EUR in the ☰ menu: only when
 * yellow or green. Input: what signalOf() gives, or null (= no circle).
 */
export function paintMenuSignal(signal) {
  const name = document.querySelector('#app-menu [data-app="chfeur"] .menu-app-name');
  name?.querySelector('.ce-signal')?.remove();
  if (!name || !signal || signal.level === 'low') return;
  name.append(el('span', {
    className: 'ce-signal ms-2', role: 'img', 'data-level': signal.level,
    'aria-label': t('ce.signal').replace('{percent}', String(Math.round(signal.percent))),
  }));
}

/*
 * notifyWhenGreen() — shows a message, like "New version", each time the
 * app is opened and the signal is green. Moving from another page of 00 to this one
 * isn't "opening the app": no message then.
 * Called by the calendar (the first page of the app) when Cri is logged in.
 */
export function notifyWhenGreen() {
  startMenuSignal();
  notify = true;
  // A reload counts as opening (the calendar reloads by itself on a new day).
  const [{ type } = { type: 'navigate' }] = /** @type {any[]} */ (performance.getEntriesByType('navigation'));
  const fromOtherPage = type === 'navigate' && APPS.some((app) => document.referrer.startsWith(appUrl(app)));
  if (!fromOtherPage) tell();
}

/*
 * tell() — waits for the signal; if it's green, shows the message with a button that
 * opens CHF-EUR. It stays until closed. Never two at the same time.
 */
async function tell() {
  const signal = await latest;
  if (signal?.level !== 'high' || message?.isConnected) return;
  message = showNotice({
    icon: el('span', { className: 'ce-signal', 'data-level': 'high', 'aria-hidden': 'true' }),
    title: t('ce.signalGreen'),
    detail: t('ce.signalGreenDetail'),
    actionLabel: t('ce.open'),
    onAction: () => { location.href = appUrl(APPS.find((app) => app.id === 'chfeur')); },
  });
}
