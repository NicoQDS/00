/*
 * =============================================================================
 * apps/chfeur/js/conversions.js — the Conversions card: the ones really done
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The third card (docs/chfeur.md §3.4): one line per conversion, newest first:
 *   date · CHF · EUR · fee (with the provider's name) · rate. The rate is worked
 *   out here, EUR / CHF; it isn't saved. The + in the top bar adds a conversion,
 *   tapping a line opens it again in the same form.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   apps/chfeur/js/app.js calls showConversions(). The form is conversion-form.js,
 *   the card itself is in index.html.
 * =============================================================================
 */

import { formatDate } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';
import { formatNumber } from '../../networth/js/values.js';
import { openConversionForm } from './conversion-form.js';

// Amounts always with 2 decimals ("10.000,00"), rates with 4 ("1,0816").
const MONEY = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/*
 * showConversions({ conversions, getProviders }) — fills the card and shows it,
 * with the +.
 * Inputs: conversions  — [{ id, day, chf, eur, fee_bp, provider }, …] (db.js);
 *         getProviders — gives the providers as they are now, for the form.
 * Called once by app.js, when the page opens.
 */
export function showConversions({ conversions, getProviders }) {
  let list = conversions;
  const rowsEl = document.getElementById('cv-rows');

  const draw = () => {
    // Newest day first; on the same day, the last one added first.
    list.sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
    document.getElementById('cv-empty').hidden = list.length > 0;
    document.getElementById('cv-table').hidden = list.length === 0;
    rowsEl.replaceChildren(...list.map((conversion) => {
      const { day, chf, eur, fee_bp: fee, provider } = conversion;
      // The date is a button, so the line can also be opened with the keyboard;
      // a tap anywhere on the line does the same.
      const row = el('tr', {}, [
        el('td', {}, [el('button', { type: 'button', className: 'cv-day',
          textContent: formatDate(day, { day: '2-digit', month: '2-digit', year: '2-digit' }) })]),
        el('td', { textContent: MONEY.format(chf) }),
        el('td', { className: 'cv-eur', textContent: MONEY.format(eur) }),
        el('td', {}, [
          `${formatNumber(fee)} bp`,
          el('div', { className: 'cv-provider', textContent: provider }),
        ]),
        el('td', { textContent: RATE.format(eur / chf) }),
      ]);
      row.addEventListener('click', () => open(conversion));
      return row;
    }));
  };

  // open(conversion) — the form: with a saved conversion, or null for a new one.
  const open = (conversion) => openConversionForm({
    conversion,
    providers: getProviders(),
    lastProvider: list[0]?.provider,
    onSaved: (saved) => { list = [...list.filter(({ id }) => id !== saved.id), saved]; draw(); },
    onDeleted: (gone) => { list = list.filter(({ id }) => id !== gone); draw(); },
  });

  const addButton = document.getElementById('btn-add');
  addButton.hidden = false;
  addButton.addEventListener('click', () => open(null));
  draw();
  document.getElementById('ce-conversions-card').hidden = false;
}
