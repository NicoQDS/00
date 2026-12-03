/*
 * =============================================================================
 * apps/calendar/js/event-form.js — the pop-up form to add, change or delete
 * an event
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The event form (docs/calendar.md §3.4): title, date, time, "lasts several
 *   days" switch with its end date, "maybe" switch, emoji (picked from a drop-down grid, or
 *   typed) and owner (Nico / Cri / Both). It:
 *     - fills the form with an event (to change it) or with a day (new event);
 *     - checks it (a date and an emoji are required; the title is optional);
 *     - saves it in the database (db.js) and tells app.js what changed;
 *     - deletes an event, after asking "Delete this event?" inside the form.
 *   If saving fails, the form stays open with everything you typed, and a
 *   red message says why, so you can just tap Save again (SPEC.md §3.7).
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls openEventForm(). The form itself is written
 *   in apps/calendar/index.html (the "event-modal" part).
 *
 * WHAT IS A "MODAL"?
 *   A Bootstrap pop-up window that covers the page (with a dark background)
 *   until it's closed. Bootstrap handles opening, closing (✕, Cancel, or
 *   tapping outside), the animation and keyboard focus; we only call
 *   .show() and .hide().
 * =============================================================================
 */

import { t } from '../../../core/js/i18n.js';
import { showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { isNetworkError } from '../../../core/js/supabase.js';
import { addDays, daysBetween } from '../../../core/js/dates.js';
import { saveEvent, deleteEvent } from './db.js';

// The parts of the form (found once, by their id in index.html).
const modalEl = document.getElementById('event-modal');
const form = document.getElementById('event-form');
const titleEl = document.getElementById('event-modal-title');
const fieldTitle = document.getElementById('ev-title');
const fieldDate = document.getElementById('ev-date');
const fieldTime = document.getElementById('ev-time');
const fieldMulti = document.getElementById('ev-multi');       // "Lasts several days" switch
const endBox = document.getElementById('ev-end-box');         // the end date part (hidden when the switch is off)
const fieldEnd = document.getElementById('ev-end-date');
const fieldYearly = document.getElementById('ev-yearly');     // "Repeats every year" switch
const fieldMaybe = document.getElementById('ev-maybe');       // "Maybe" switch (shown in red)
const fieldEmoji = document.getElementById('ev-emoji');   // the chosen emoji (inside the menu)
const emojiButton = document.getElementById('ev-emoji-button');
const emojiGrid = document.getElementById('ev-emoji-grid');
const emojiNone = document.getElementById('ev-emoji-none');
const deleteButton = document.getElementById('ev-delete');
const saveButton = document.getElementById('ev-save');
const confirmBox = document.getElementById('ev-confirm-delete');
const confirmYes = document.getElementById('ev-delete-yes');
const confirmNo = document.getElementById('ev-delete-no');

// THE EMOJI IN THE DROP-DOWN MENU, in this order.
// To add, remove or reorder emoji, edit this list (any emoji works; copy it
// from e.g. https://emojipedia.org). Any other emoji can still be typed in
// the small field under the grid.
const EMOJIS = [
  '📌', '💕', '❤️', '🎂', '🎉', '🎁', '🎄',
  '🍽️', '🍕', '☕', '🍷', '🛒', '🏠', '🧹',
  '💻', '💼', '📞', '📚', '💰', '✉️', '📝',
  '🚁', '🛵', '🚗', '🚆', '✈️', '🧳', '🏖',
  '🏥', '🦷', '💊', '💇', '🏋️', '⚽', '🏊',
  '🚴', '⛷️', '🎬', '🎵', '👶', '🐈‍⬛', '🐶',
];

// What the form is currently working on (set by openEventForm):
//   current.event     — the event being changed, or null for a new one;
//   current.onSaved   — what to call after a successful save;
//   current.onDeleted — what to call after the event is deleted (or turned
//                       out to be already gone).
let current = null;

// True while the form is talking to the database (no double taps).
let busy = false;

// For multi-day events (docs/calendar.md §3.4, "Moving an event"):
//   lastStart    — the start date as it was before you changed it, so we
//                  know how far the end date must move with it;
//   endTouched   — true once you changed the end date by hand: from then on,
//                  changing the start date no longer moves the end date.
let lastStart = '';
let endTouched = false;

/*
 * openEventForm(options) — opens the form.
 * options:
 *   event        — an event to change, or nothing for a new event;
 *   date         — for a new event: its day ("YYYY-MM-DD");
 *   owner        — for a new event: who it starts as ('both');
 *   onSaved(oldEvent, savedEvent) — called after saving (oldEvent is null
 *                  for a new event), so app.js can redraw the right days;
 *   onDeleted(event) — called after deleting.
 * Called from app.js when you tap an event, or "+ Add event".
 */
export function openEventForm({ event = null, date, owner, onSaved, onDeleted }) {
  current = { event, onSaved, onDeleted };

  // 1. Title of the window, and the Delete button only for existing events.
  titleEl.textContent = t(event ? 'cal.editEvent' : 'cal.newEvent');
  deleteButton.hidden = !event;
  confirmBox.hidden = true;

  // 2. Fill in the fields. The database gives times as "20:30:00": the
  //    time field wants "20:30", so we keep the first 5 characters.
  fieldTitle.value = event?.title ?? '';
  fieldDate.value = event?.date ?? date;
  fieldTime.value = event?.time ? event.time.slice(0, 5) : '';
  fieldEmoji.value = event?.emoji ?? '';
  showEmoji();
  // Multi-day: the switch is on only for an event that has an end date.
  fieldMulti.checked = Boolean(event?.end_date);
  fieldEnd.value = event?.end_date ?? '';
  fieldYearly.checked = Boolean(event?.yearly);
  fieldMaybe.checked = Boolean(event?.maybe);
  lastStart = fieldDate.value;
  endTouched = false;
  fieldEnd.classList.remove('is-invalid');
  showEndDate();
  const chosenOwner = event?.owner ?? owner;
  for (const radio of form.elements['ev-owner']) radio.checked = radio.value === chosenOwner;

  // 3. Forget the red "Choose an emoji" mark from a previous use, and show it.
  emojiButton.classList.remove('is-invalid');
  setBusy(false);
  window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

// ===========================================================================
// MULTI-DAY EVENTS: the "Lasts several days" switch and the end date
// ===========================================================================

/*
 * showEndDate() — shows the end date field when the switch is on, hides it
 * when it's off. When it appears and has no sensible value yet (empty, or
 * not after the start), it starts at the day after the start date.
 * "min" makes the phone's date picker grey out the days before the start.
 * Called when the form opens and when the switch is flipped.
 */
function showEndDate() {
  endBox.hidden = !fieldMulti.checked;
  fieldEnd.min = fieldDate.value;
  if (fieldMulti.checked && (!fieldEnd.value || fieldEnd.value <= fieldDate.value)) {
    fieldEnd.value = addDays(fieldDate.value, 1);
  }
}

// The two switches exclude each other (a yearly event is always one day
// long, docs/calendar.md §3.4): turning one on turns the other off.
fieldMulti.addEventListener('change', () => {
  if (fieldMulti.checked) fieldYearly.checked = false;
  showEndDate();
});
fieldYearly.addEventListener('change', () => {
  if (fieldYearly.checked) fieldMulti.checked = false;
  showEndDate();
});

// Changing the end date by hand: remember it (see endTouched above) and
// remove the red mark, if any.
fieldEnd.addEventListener('input', () => {
  endTouched = true;
  fieldEnd.classList.remove('is-invalid');
});

// Changing the start date: if the end date was not changed by hand, it moves
// by the same number of days, so the event keeps its length
// (e.g. 5–7 Jan, start moved to 10 Jan → 10–12 Jan).
fieldDate.addEventListener('change', () => {
  if (fieldDate.value && lastStart && fieldEnd.value && !endTouched) {
    fieldEnd.value = addDays(fieldEnd.value, daysBetween(lastStart, fieldDate.value));
  }
  if (fieldDate.value) lastStart = fieldDate.value;
  fieldEnd.min = fieldDate.value;
});

// ===========================================================================
// THE EMOJI DROP-DOWN MENU
// ===========================================================================

/*
 * showEmoji() — shows the chosen emoji on the button that opens the menu,
 * or "—" when there is none.
 * Called when the form opens and every time the emoji changes.
 */
function showEmoji() {
  emojiButton.textContent = fieldEmoji.value.trim() || '—';
  if (fieldEmoji.value.trim()) emojiButton.classList.remove('is-invalid'); // chosen: no red mark
}

/*
 * pickEmoji(emoji) — chooses an emoji ('' = none), shows it on the button
 * and closes the menu.
 * Called when you tap an emoji in the grid, or "none".
 */
function pickEmoji(emoji) {
  fieldEmoji.value = emoji;
  showEmoji();
  window.bootstrap.Dropdown.getOrCreateInstance(emojiButton).hide();
}

// Build the grid once: one button per emoji of the list above.
emojiGrid.append(...EMOJIS.map((emoji) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'emoji-choice';
  button.textContent = emoji;
  button.addEventListener('click', () => pickEmoji(emoji));
  return button;
}));
emojiNone.addEventListener('click', () => pickEmoji(''));
// Typing an emoji in the small field shows it on the button straight away.
fieldEmoji.addEventListener('input', showEmoji);
// Enter in that field closes the menu (instead of saving the whole form).
fieldEmoji.addEventListener('keydown', (keyEvent) => {
  if (keyEvent.key === 'Enter') {
    keyEvent.preventDefault();
    window.bootstrap.Dropdown.getOrCreateInstance(emojiButton).hide();
  }
});

/*
 * setBusy(value) — while the form is saving or deleting, its buttons are
 * disabled; afterwards they work again (except while offline, see
 * updateOnlineButtons() in core/js/ui.js).
 */
function setBusy(value) {
  busy = value;
  for (const button of [saveButton, deleteButton, confirmYes]) button.disabled = value;
  if (!value) updateOnlineButtons();
}

/*
 * readForm() — the form's contents, ready for the database:
 * { date, end_date, yearly, time, emoji, title, owner, maybe }. An empty time or title
 * becomes null ("nothing"), and spaces around the title and emoji are removed.
 * end_date is null ("one day only") when the switch is off, or when the end
 * is the same day as the start.
 */
function readForm() {
  const multi = fieldMulti.checked && fieldEnd.value > fieldDate.value;
  return {
    title: fieldTitle.value.trim() || null,
    date: fieldDate.value,
    end_date: multi ? fieldEnd.value : null,
    yearly: fieldYearly.checked,
    time: fieldTime.value || null,
    emoji: fieldEmoji.value.trim() || null,
    owner: form.elements['ev-owner'].value,
    maybe: fieldMaybe.checked,
  };
}

/*
 * showSaveError(error) — the red message after a failed save or delete:
 *   - the event was deleted meanwhile by the other person → "This event no
 *     longer exists", the form closes and app.js removes it from the screen;
 *   - no connection → "No connection…";
 *   - anything else → "Something went wrong".
 * In the last two cases the form stays open with what you typed.
 */
function showSaveError(error) {
  if (error?.code === 'gone') {
    showToast(t('cal.eventGone'), { danger: true });
    current.onDeleted(current.event);
    window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    return;
  }
  showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
}

/*
 * SAVE — runs when you tap Save (or press Enter in a field): the browser
 * "submits" the form, and we take over (preventDefault stops the page from
 * reloading, which is what a form would do by itself).
 */
form.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  if (busy) return;

  // 1. Check: an emoji is required (docs/calendar.md §3.4); the title is
  //    optional. Bootstrap's "is-invalid" class gives the emoji field a red
  //    border and shows the message under it ("Choose an emoji").
  //    (A date is always there: the field starts filled and a phone's date
  //    picker can't be emptied; if it somehow is, we don't save either.)
  if (!fieldEmoji.value.trim()) {
    emojiButton.classList.add('is-invalid');
    emojiButton.focus();
    return;
  }
  if (!fieldDate.value) {
    fieldDate.focus();
    return;
  }
  // Multi-day: the end date is needed and can't be before the start date
  // (the database checks this too). Day strings compare correctly as text.
  if (fieldMulti.checked && (!fieldEnd.value || fieldEnd.value < fieldDate.value)) {
    fieldEnd.classList.add('is-invalid');
    fieldEnd.focus();
    return;
  }

  // 2. Save, then tell app.js and close the form.
  setBusy(true);
  try {
    const saved = await saveEvent(readForm(), current.event?.id);
    current.onSaved(current.event, saved);
    window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});

/*
 * DELETE — "Delete" only shows the question "Delete this event?" with
 * "Yes, delete" and "Cancel"; the event is deleted only after "Yes".
 */
deleteButton.addEventListener('click', () => {
  confirmBox.hidden = false;
  confirmYes.focus();
});
confirmNo.addEventListener('click', () => {
  confirmBox.hidden = true;
  deleteButton.focus();
});
confirmYes.addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await deleteEvent(current.event.id);
    current.onDeleted(current.event);
    window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  } catch (error) {
    showSaveError(error);
  } finally {
    setBusy(false);
  }
});
