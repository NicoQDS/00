/*
 * =============================================================================
 * apps/chfeur/js/convert.js — the Conversion card
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The second card (docs/chfeur.md §3.3): you type an amount in francs and see,
 *   for each provider, the euros you get after its fee and how many fewer they are
 *   than at the plain rate (= Cash, which has no fee). It recalculates while you
 *   type. The labels icon in the bottom bar opens the window to change the providers.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   apps/chfeur/js/app.js calls showConvertCard(). The maths is afterFee() in
 *   rates.js, the window is providers-form.js. Numbers are read and written the
 *   Italian way by Patrimonio's values.js. The card itself is in index.html.
 * =============================================================================
 */

import { el } from '../../../core/js/ui.js';
import { formatNumber, parseNumber } from '../../networth/js/values.js';
import { afterFee } from './rates.js';
import { alignColumns } from './columns.js';
import { openProvidersForm } from './providers-form.js';

// The francs written in the field when the page opens. To change them, change this.
const START_CHF = 10000;

// Euros, always with 2 decimals: "9.250,00".
const EUROS = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });

const amountField = /** @type {HTMLInputElement} */ (document.getElementById('ce-amount'));
const rowsEl = document.getElementById('ce-conversions');
const editButton = document.getElementById('btn-providers');

/*
 * showConvertCard({ rate, providers, canEdit, onProviders }) — fills the card and shows it.
 * Inputs: rate      — how many euros 1 CHF is worth (the newest rate);
 *         providers — [{ id, name, fee_bp }, …] (db.js, loadProviders);
 *         canEdit   — false hides that icon (the table isn't in Supabase yet);
 *         onProviders(providers) — called when they are changed in the window.
 * Called once by app.js, when the page opens.
 */
export function showConvertCard({ rate, providers, canEdit, onProviders }) {
  let list = providers;

  // One line per provider: name, euros ("—" when the amount isn't a number), the
  // difference from the plain rate, e.g. "−43,43" (nothing without a fee), and fee.
  // It's worked out from the rounded euros, so it matches what you read.
  const draw = () => {
    const chf = parseNumber(amountField.value);
    const valid = chf !== null && chf >= 0;
    amountField.classList.toggle('is-invalid', !valid && amountField.value.trim() !== '');
    const cents = (fee) => Math.round(afterFee(chf, rate, fee) * 100);
    const less = (fee) => (valid ? cents(0) - cents(fee) : 0);
    rowsEl.replaceChildren(...list.map(({ name, fee_bp: fee }) => el('li', {}, [
      el('span', { className: 'ce-provider', textContent: name }),
      el('span', { className: 'ce-euros', textContent: valid ? `€ ${EUROS.format(cents(fee) / 100)}` : '—' }),
      el('span', { className: 'ce-less', textContent: less(fee) > 0 ? `−${EUROS.format(less(fee) / 100)}` : '' }),
      // The invisible ⓘ takes the same room as the real one in the third card, so
      // the fees are exactly under each other.
      el('span', { className: 'ce-fee' }, [`${formatNumber(fee)} bp `,
        el('i', { className: 'bi bi-info-circle invisible', 'aria-hidden': 'true' })]),
    ])));
    alignColumns();
  };

  amountField.value = formatNumber(START_CHF);
  amountField.addEventListener('focus', () => amountField.select()); // typing replaces the old number
  amountField.addEventListener('input', draw);
  // Leaving the field (or Enter) writes the number with its dots: 10000 → 10.000.
  amountField.addEventListener('change', () => {
    const chf = parseNumber(amountField.value);
    if (chf !== null && chf >= 0) amountField.value = formatNumber(chf);
  });
  amountField.addEventListener('keydown', (event) => { if (event.key === 'Enter') amountField.blur(); });

  editButton.hidden = !canEdit;
  editButton.addEventListener('click', () => openProvidersForm({
    providers: list,
    onChanged: (changed) => { list = changed; draw(); onProviders(list); },
  }));

  draw();
  document.getElementById('ce-convert').hidden = false;
  alignColumns(); // again: a hidden card can't be measured
}
