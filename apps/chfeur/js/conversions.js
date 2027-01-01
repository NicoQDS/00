/*
 * =============================================================================
 * apps/chfeur/js/conversions.js — the Conversions card: the ones really done
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The third card (docs/chfeur.md §3.4): one line per conversion, newest first:
 *   date · amount (EUR, with CHF under it) · rate · fee (its ⓘ shows
 *   the provider's name). The rate is worked out here: EUR / CHF, or CHF / EUR when the
 *   first card shows francs (⇄); it isn't saved. The + in the top bar
 *   adds a conversion, tapping a line opens it again in the same form.
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   apps/chfeur/js/app.js calls showConversions(). The form is conversion-form.js,
 *   the card itself is in index.html.
 * =============================================================================
 */

import { formatDate } from '../../../core/js/i18n.js';
import { el } from '../../../core/js/ui.js';
import { formatNumber } from '../../networth/js/values.js';
import { alignColumns } from './columns.js';
import { openConversionForm } from './conversion-form.js';

// Amounts always with 2 decimals ("10.000,00"), rates with 4 ("1,0816").
const MONEY = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

/*
 * providerInfo(provider) — the ⓘ after a fee: tapping it shows the provider's name
 * in a small bubble (a Bootstrap "tooltip"), as Patrimonio does with its rates;
 * tapping elsewhere hides it.
 */
function providerInfo(provider) {
  const button = el('button', { type: 'button', className: 'nw-info', 'aria-label': provider }, [
    el('i', { className: 'bi bi-info-circle', 'aria-hidden': 'true' }),
  ]);
  /** @type {any} */ (window).bootstrap.Tooltip.getOrCreateInstance(button, { title: provider });
  button.addEventListener('click', (event) => event.stopPropagation()); // don't open the line's form
  return button;
}

/*
 * showConversions({ conversions, getProviders, getMain, onChanged }) — fills the card and shows it,
 * with its title and the +.
 * Inputs: conversions  — [{ id, day, chf, eur, fee_bp, provider }, …] (db.js);
 *         getProviders — gives the providers as they are now, for the form;
 *         getMain      — gives the page's main currency now, 'eur' or 'chf';
 *         onChanged(conversions) — called after one is added, changed or deleted.
 * Returns a function that draws the lines again: app.js calls it after a tap on ⇄.
 * Called once by app.js, when the page opens.
 */
export function showConversions({ conversions, getProviders, getMain, onChanged }) {
  let list = conversions;
  const rowsEl = document.getElementById('cv-rows');

  const draw = () => {
    // Newest day first; on the same day, the last one added first.
    list.sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
    document.getElementById('cv-empty').hidden = list.length > 0;
    document.getElementById('cv-table').hidden = list.length === 0;
    // The old lines go away: their open bubbles too.
    for (const button of rowsEl.querySelectorAll('.nw-info')) {
      /** @type {any} */ (window).bootstrap.Tooltip.getInstance(button)?.dispose();
    }
    rowsEl.replaceChildren(...list.map((conversion) => {
      const { day, chf, eur, fee_bp: fee, provider } = conversion;
      // The date is a button, so the line can also be opened with the keyboard;
      // a tap anywhere on the line, except the ⓘ, does the same.
      const row = el('tr', {}, [
        el('td', {}, [el('button', { type: 'button', className: 'cv-day',
          textContent: formatDate(day, { day: '2-digit', month: '2-digit', year: '2-digit' }) })]),
        el('td', {}, [
          el('div', { className: 'cv-eur', textContent: `€ ${MONEY.format(eur)}` }),
          el('div', { className: 'cv-under', textContent: `CHF ${MONEY.format(chf)}` }),
        ]),
        el('td', { textContent: RATE.format(getMain() === 'eur' ? eur / chf : chf / eur) }),
        el('td', {}, [`${formatNumber(fee)} bp `, providerInfo(provider)]),
      ]);
      row.addEventListener('click', () => open(conversion));
      return row;
    }));
    alignColumns();
  };

  // change(newList) — keeps the new list, redraws the card and tells app.js.
  const change = (newList) => { list = newList; draw(); onChanged(list); };

  // open(conversion) — the form: with a saved conversion, or null for a new one.
  const open = (conversion) => openConversionForm({
    conversion,
    providers: getProviders(),
    lastProvider: list[0]?.provider,
    onSaved: (saved) => change([...list.filter(({ id }) => id !== saved.id), saved]),
    onDeleted: (gone) => change(list.filter(({ id }) => id !== gone)),
  });

  const addButton = document.getElementById('btn-add');
  addButton.hidden = false;
  addButton.addEventListener('click', () => open(null));
  draw();
  document.getElementById('ce-history').hidden = false;
  alignColumns(); // again: a hidden card can't be measured
  return draw;
}
