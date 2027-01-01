/*
 * =============================================================================
 * apps/chfeur/js/signal.js — the circle after the rate, and its limits
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The signal (docs/chfeur.md §3.5): a circle, grey, yellow or green, that says if
 *   it's a good moment to change francs into euros. The last button of the bottom
 *   bar opens a small window to change its two limits: yellow from, green above.
 *   They are saved in Supabase, one pair for both people.
 *   If saving fails, the window stays open with what you typed (SPEC.md §3.7).
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   apps/chfeur/js/app.js calls showSignal(). The maths is signalOf() in rates.js.
 *   The circle, the button and the window are in index.html.
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { formatNumber, parseNumber } from '../../networth/js/values.js';
import { signalOf } from './rates.js';
import { saveLimits } from './db.js';
import { paintMenuSignal } from './menu-signal.js';

const circle = document.getElementById('ce-signal');
const button = document.getElementById('btn-signal');
const modalEl = document.getElementById('signal-modal');
const yellowField = /** @type {HTMLInputElement} */ (document.getElementById('sg-yellow'));
const greenField = /** @type {HTMLInputElement} */ (document.getElementById('sg-green'));
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('sg-save'));

// The Bootstrap modal object, to open / close the window.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

/*
 * showSignal({ rates, limits, canEdit }) — colours the circle and connects the button.
 * Inputs: rates   — every daily rate, oldest first (at least one);
 *         limits  — { yellow_from, green_above }, in percent (db.js, loadLimits);
 *         canEdit — false hides the button (the table isn't in Supabase yet).
 * It's always about francs into euros: ⇄ doesn't change it.
 * Called once by app.js, when the page opens.
 */
export function showSignal({ rates, limits, canEdit }) {
  let now = limits;

  // The colour, here and in the ☰ menu; screen readers read the percentage.
  const draw = () => {
    const signal = signalOf(rates, now);
    const { percent, level } = signal;
    paintMenuSignal(signal);
    circle.dataset.level = level;
    circle.setAttribute('aria-label', t('ce.signal').replace('{percent}', String(Math.round(percent))));
    document.getElementById('sg-now').textContent = t('ce.signalNow').replace('{percent}', formatNumber(Math.round(percent)));
  };
  draw();
  circle.hidden = false;
  button.hidden = !canEdit;

  button.addEventListener('click', () => {
    yellowField.value = formatNumber(now.yellow_from);
    greenField.value = formatNumber(now.green_above);
    for (const field of [yellowField, greenField]) field.classList.remove('is-invalid');
    updateOnlineButtons();
    modal().show();
  });

  // SAVE — preventDefault stops the page from reloading, as a form would do.
  document.getElementById('signal-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saveButton.disabled) return; // already saving, or offline
    const typed = readLimits();
    if (!typed) {
      showToast(t('ce.wrongLimits'), { danger: true });
      return;
    }
    saveButton.disabled = true;
    try {
      now = await saveLimits(typed);
      draw();
      modal().hide();
    } catch (error) {
      showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    } finally {
      updateOnlineButtons();
    }
  });
}

/*
 * readLimits() — the two limits typed, or null when one is wrong (it turns red):
 * both from 0 to 100, and the yellow one not above the green one.
 */
function readLimits() {
  const [yellow, green] = [yellowField, greenField].map((field) => {
    const value = parseNumber(field.value);
    const wrong = value === null || value < 0 || value > 100;
    field.classList.toggle('is-invalid', wrong);
    return wrong ? null : Math.round(value * 100) / 100;
  });
  if (yellow !== null && green !== null && yellow > green) yellowField.classList.add('is-invalid');
  const wrong = /** @type {HTMLElement} */ (modalEl.querySelector('.is-invalid'));
  wrong?.focus();
  return wrong ? null : { yellow_from: yellow, green_above: green };
}
for (const field of [yellowField, greenField]) {
  field.addEventListener('focus', () => field.select()); // typing replaces the old number
  field.addEventListener('input', () => field.classList.remove('is-invalid'));
}
