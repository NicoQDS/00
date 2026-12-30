/*
 * =============================================================================
 * apps/networth/js/entry-form.js — the pop-up form to type in a day's values
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The app's only input (docs/networth.md §3.4). One line per account, under
 *   its category: the amount and the % to be considered. It:
 *     - starts from the last saved values, so you change only what moved;
 *     - reads the TUR online for the accounts that pay "TUR + something" (rate.js):
 *       the rate is shown after the account's name and saved with the values;
 *     - has a date, today unless you choose a past day. Every line is saved
 *       under it; saving a day that already has values replaces them;
 *     - deletes a saved day, after asking.
 *   If saving fails, the form stays open with everything you typed (SPEC.md §3.7).
 *   It works like Spesa's item form (apps/lists/js/item-form.js).
 *
 * WHO USES IT
 *   apps/networth/js/app.js calls openEntryForm(). The window itself is in
 *   apps/networth/index.html (the "entry-modal" part); its lines are made here.
 * =============================================================================
 */

import { t, formatDate } from '../../../core/js/i18n.js';
import { today } from '../../../core/js/dates.js';
import { el, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { saveEntries, deleteDay } from './db.js';
import { loadTur } from './rate.js';
import { formatNumber, parseNumber } from './values.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('entry-modal');
const form = /** @type {HTMLFormElement} */ (document.getElementById('entry-form'));
const dateField = /** @type {HTMLInputElement} */ (document.getElementById('entry-date'));
const linesEl = document.getElementById('entry-lines');
const saveButton = /** @type {HTMLButtonElement} */ (document.getElementById('entry-save'));
const deleteButton = /** @type {HTMLButtonElement} */ (document.getElementById('entry-delete'));
const confirmBox = document.getElementById('entry-confirm');
const confirmText = document.getElementById('entry-confirm-text');
const confirmYes = /** @type {HTMLButtonElement} */ (document.getElementById('entry-delete-yes'));
const confirmNo = document.getElementById('entry-delete-no');

// The Bootstrap modal object, to open / close the form.
const modal = () => /** @type {any} */ (window).bootstrap.Modal.getOrCreateInstance(modalEl);

// The biggest amount the database accepts (numeric(14,2)).
const MAX_AMOUNT = 999_999_999_999;

// The form's lines: [{ account, amountField, percentField, saved, rateEl }, …]
// (saved = the value the line started from; rateEl = where its rate goes, or null).
let lines = [];
let tur = null;       // the chosen day's TUR, on its way (see askTur)
let options = null;   // what openEntryForm() was given
let typed = false;    // true once you've typed in a field
let busy = false;     // true while saving or deleting (no double taps)

// A rate always has at least 2 decimals: "2,30".
const RATE = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

/*
 * openEntryForm(options) — fills the form and opens it.
 * options:
 *   accounts   — the person's accounts (db.js, loadAccounts);
 *   categories — the categories' ids, in the order to show them;
 *   entries    — every saved value, oldest first (db.js, loadEntries);
 *   day        — the date to start from (today if left out);
 *   onSaved(rows) — called after saving, so app.js can redraw.
 *   onDeleted(day) — called after deleting a day.
 * Called when you tap the + in the top bar, or a day in the history (js/history.js).
 */
export function openEntryForm(given) {
  options = given;
  dateField.max = today(); // no future days
  dateField.value = options.day ?? today();
  dateField.classList.remove('is-invalid');
  drawLines();
  showDelete();
  askTur();
  setBusy(false);
  modal().show();
}

// Another date: show that day's values, unless you've already typed something
// (then what you typed stays, only the TUR is asked again).
dateField.addEventListener('change', () => {
  showDelete();
  dateField.classList.toggle('is-invalid', !dateOk());
  if (!dateOk()) return;
  if (!typed) drawLines();
  askTur();
});

/*
 * showDelete() — "Delete" is there only when the chosen day has saved values.
 * An open question is closed: it was about another day.
 */
function showDelete() {
  deleteButton.hidden = !options.entries.some((entry) => entry.day === dateField.value);
  confirmBox.hidden = true;
}

/*
 * dateOk() — true when the date is filled in and not in the future.
 */
function dateOk() {
  return dateField.value !== '' && dateField.value <= today();
}

/*
 * drawLines() — (re)makes all the lines for the chosen date.
 */
function drawLines() {
  const { accounts, categories, entries } = options;
  removeTips();
  typed = false;

  // 1. Each account's starting value: the one saved on the chosen day or the
  //    last one before it; if there's none, the first one after it. The entries are
  //    oldest first, so among the earlier ones the last put in the Map wins.
  const last = new Map();
  for (const entry of entries) {
    if (entry.day <= dateField.value || !last.has(entry.account_id)) last.set(entry.account_id, entry);
  }

  // 2. One block per category that has accounts: its name, then its lines, the
  //    biggest amount first (a debt is negative, so it comes last). Equal
  //    amounts, and accounts without one, keep the database's order. The lines
  //    don't move while you type: only the next time the form is filled.
  const amountOf = (account) => last.get(account.id)?.amount ?? 0;
  lines = [];
  linesEl.replaceChildren(...categories.flatMap((category) => {
    const own = accounts.filter((account) => account.category === category)
      .sort((a, b) => amountOf(b) - amountOf(a));
    if (own.length === 0) return [];
    return [el('fieldset', {}, [
      el('legend', { className: 'nw-entry-category' }, [
        el('span', { className: `nw-cat-dot cat-${category}`, 'aria-hidden': 'true' }),
        t(`nw.cat.${category}`),
      ]),
      ...own.map((account) => makeLine(account, last.get(account.id))),
    ])];
  }));
}

/*
 * removeTips() — takes the rates' ⓘ bubbles away: when the form closes, or
 * before the rates are written again.
 */
function removeTips() {
  for (const { rateEl } of lines) {
    const button = rateEl?.querySelector('.nw-info');
    if (button) /** @type {any} */ (window).bootstrap.Tooltip.getInstance(button)?.dispose();
  }
}
modalEl.addEventListener('hidden.bs.modal', removeTips);

/*
 * makeLine(account, saved) — one line of the form: name, amount, %. A debt is
 * typed as a normal number, with a "−" shown after the €; it's saved as negative.
 * "saved" = its last saved value, or undefined the first time (empty amount, 100%).
 */
function makeLine(account, saved) {
  // The name, then the description (if any) in smaller letters, as in the calendar.
  const fullName = [account.name, account.description].filter(Boolean).join(' ');
  const field = (id, value, label) => el('input', {
    id, value, type: 'text', inputMode: 'decimal', autocomplete: 'off',
    className: 'form-control form-control-sm text-end', 'aria-label': `${fullName}: ${label}`,
  });
  const shown = saved && (account.is_debt ? Math.abs(saved.amount) : saved.amount);
  const amountField = field(`en-amount-${account.id}`, saved ? formatNumber(shown) : '', t('nw.amount'));
  amountField.placeholder = '0';
  const percentField = field(`en-percent-${account.id}`, formatNumber(saved?.percent ?? 100), t('nw.percent'));
  for (const input of [amountField, percentField]) {
    input.addEventListener('focus', () => input.select()); // typing replaces the old number
    input.addEventListener('input', () => {
      typed = true;
      input.classList.remove('is-invalid');
    });
  }

  const rateEl = account.rate_spread === null ? null : el('span', { className: 'nw-entry-desc' });
  lines.push({ account, amountField, percentField, saved, rateEl });

  return el('div', { className: 'nw-entry-line' }, [
    el('div', {}, [
      el('label', { htmlFor: amountField.id }, [
        account.name,
        ...(account.description ? [' ', el('span', { className: 'nw-entry-desc', textContent: account.description })] : []),
      ]),
      ...(rateEl ? [' ', rateEl] : []),
    ]),
    el('div', { className: 'input-group input-group-sm nw-entry-amount' }, [
      el('span', { className: 'input-group-text', textContent: '€' }),
      ...(account.is_debt ? [el('span', { className: 'input-group-text nw-entry-minus', textContent: '−' })] : []),
      amountField,
    ]),
    el('div', { className: 'input-group input-group-sm nw-entry-percent' }, [
      percentField,
      el('span', { className: 'input-group-text', textContent: '%' }),
    ]),
  ]);
}

/*
 * askTur() — asks the ECB for the chosen day's TUR, if an account needs it, and
 * shows the rates when it arrives.
 * It doesn't wait: "tur" is a promise (an answer that comes later) that Save
 * waits for. It becomes null when the ECB doesn't answer (at most 8 seconds).
 */
function askTur() {
  const needed = options.accounts.some((account) => account.rate_spread !== null);
  tur = needed ? loadTur(dateField.value).catch(() => null) : null;
  removeTips();
  for (const { rateEl } of lines) rateEl?.replaceChildren();
  const asked = tur;
  // If another date was chosen meanwhile, this answer is no longer needed.
  asked?.then((turNow) => { if (asked === tur) showRates(turNow); });
}

/*
 * showRates(turNow) — writes each rate after its account's name, small like a
 * description: "2,30% ⓘ". Tapping the ⓘ shows how it's worked out
 * ("TUR 2,15% + 0,15%") in a small bubble (a Bootstrap "tooltip"); tapping
 * elsewhere hides it. Without the TUR (null) the bubble says so, and with
 * no rate saved for that day there's a "–".
 */
function showRates(turNow) {
  for (const line of lines.filter(({ rateEl }) => rateEl)) {
    const rate = rateOf(line, turNow);
    const detail = turNow === null
      ? t('nw.turMissing') : `TUR ${RATE.format(turNow)}% + ${RATE.format(line.account.rate_spread)}%`;
    const button = el('button', { type: 'button', className: 'nw-info', 'aria-label': detail }, [
      el('i', { className: 'bi bi-info-circle', 'aria-hidden': 'true' }),
    ]);
    line.rateEl.replaceChildren(rate === null ? '–' : `${RATE.format(rate)}%`, ' ', button);
    // container: inside the window, or the bubble would stay behind it.
    /** @type {any} */ (window).bootstrap.Tooltip.getOrCreateInstance(button, { title: detail, container: modalEl });
  }
}

/*
 * rateOf(line, turNow) — the rate to save for a line: TUR + spread, or null for
 * an account without a rate. Without the TUR: the rate already saved for that same
 * day, or null. Never another day's rate: it could be wrong.
 */
function rateOf({ account, saved }, turNow) {
  if (account.rate_spread === null) return null;
  if (turNow === null) return saved?.day === dateField.value ? saved.rate : null;
  return Math.round((turNow + account.rate_spread) * 1000) / 1000; // no 2.3000000000000003
}

/*
 * setBusy(value) — while saving or deleting, the buttons are disabled; afterwards
 * they work again (except while offline, see updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  for (const button of [saveButton, deleteButton, confirmYes]) button.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * readForm() — the lines (without the rate) ready for the database, or null when a field is wrong
 * (it turns red). An empty amount is 0; the % must be from 0 to 100.
 */
function readForm() {
  const day = dateField.value;
  dateField.classList.toggle('is-invalid', !dateOk());
  const rows = lines.map(({ account, amountField, percentField }) => {
    const number = amountField.value.trim() === '' ? 0 : parseNumber(amountField.value);
    const percent = parseNumber(percentField.value);
    amountField.classList.toggle('is-invalid', number === null || Math.abs(number) > MAX_AMOUNT);
    percentField.classList.toggle('is-invalid', percent === null || percent < 0 || percent > 100);
    // "0 -" and not just "-": so that a debt of 0 is 0 and not "-0".
    const amount = account.is_debt ? 0 - Math.abs(number) : number;
    return { day, account_id: account.id, amount, percent };
  });
  const wrong = /** @type {HTMLElement} */ (form.querySelector('.is-invalid'));
  wrong?.focus();
  return wrong ? null : rows;
}

/*
 * SAVE — runs when you tap Save (or press Enter in a field). preventDefault
 * stops the page from reloading, which is what a form would do by itself.
 */
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const values = readForm();
  if (!values) {
    showToast(t('nw.wrongNumber'), { danger: true });
    return;
  }
  setBusy(true);
  try {
    const turNow = await tur;
    const rows = values.map((row, i) => ({ ...row, rate: rateOf(lines[i], turNow) }));
    await saveEntries(rows);
    options.onSaved(rows);
    modal().hide();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    setBusy(false);
  }
});

/*
 * DELETE — "Delete" only shows the question, with the date and "Yes, delete" /
 * "Cancel"; the day is deleted only after "Yes". If that fails, the form stays open.
 */
deleteButton.addEventListener('click', () => {
  const day = formatDate(dateField.value, { day: 'numeric', month: 'long', year: 'numeric' });
  confirmText.textContent = t('nw.confirmDelete').replace('{day}', day);
  confirmBox.hidden = false;
  confirmYes.focus();
});
confirmNo.addEventListener('click', () => {
  confirmBox.hidden = true;
  deleteButton.focus();
});
confirmYes.addEventListener('click', async () => {
  if (busy) return;
  const day = dateField.value;
  setBusy(true);
  try {
    await deleteDay(day);
    options.onDeleted(day);
    modal().hide();
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
  } finally {
    setBusy(false);
  }
});
