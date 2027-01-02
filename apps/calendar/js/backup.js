/*
 * =============================================================================
 * apps/calendar/js/backup.js — backup & restore (docs/calendar.md §3.7)
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The free Supabase plan keeps no backups, so the calendar makes its own:
 *     - "Scarica backup" (⚙️ Settings) saves ONE file on the phone,
 *       calendario-backup-YYYY-MM-DD.json, with all places, days and events;
 *     - "Ripristina da backup" reads such a file, shows what's inside, asks
 *       "are you sure?", downloads a backup of the CURRENT data first (so a
 *       wrong restore can be undone), then replaces everything with the
 *       file's contents in one safe step (cal_restore_backup in the database);
 *     - a REMINDER (a notification) when the last backup
 *       made on this phone is more than 30 days old (or there's none).
 *
 * THE FILE
 *   Plain text in JSON format (the way JavaScript writes data as text):
 *     { "app": "calendar", "format": 1, "created_at": "2026-12-01T10:00:00Z",
 *       "places": [...], "days": [...], "events": [...], "work": [...] }
 *   "format" is a version number: if the shape of the file ever changes, it
 *   goes up, and the restore function in the database learns the new one.
 *
 * WHO USES IT
 *   apps/calendar/js/app.js calls initBackup() once when the calendar starts.
 * =============================================================================
 */

import { isNetworkError } from '../../../core/js/supabase.js';
import { t, formatDate } from '../../../core/js/i18n.js';
import { el, showNotice, showToast, updateOnlineButtons } from '../../../core/js/ui.js';
import { today, daysBetween } from '../../../core/js/dates.js';
import { loadBackupData, restoreBackup } from './db.js';

// The parts of the page (found once, by their id in index.html).
// The /** @type {...} */ (...) parts only tell the code editor what kind of
// element each one is (a text field, a button, ...), so it knows that
// .value, .checked or .disabled exist. They change nothing when the app runs.
const settingsModal = document.getElementById('settings-modal');
const lastLine = document.getElementById('backup-last');
const downloadButton = /** @type {HTMLButtonElement} */ (document.getElementById('backup-download'));
const restoreButton = /** @type {HTMLButtonElement} */ (document.getElementById('backup-restore'));
const fileInput = /** @type {HTMLInputElement} */ (document.getElementById('backup-file'));
const confirmBox = document.getElementById('restore-confirm');
const summary = document.getElementById('restore-summary');
const restoreYes = /** @type {HTMLButtonElement} */ (document.getElementById('restore-yes'));
const restoreNo = document.getElementById('restore-no');

// The format version this app writes and understands.
const FORMAT = 1;

// After how many days without a backup the reminder appears.
const REMINDER_DAYS = 30;

// Where this phone remembers the day of its last backup ("localStorage" =
// a small notebook the browser keeps for each website, even after closing).
const LAST_BACKUP_KEY = 'cal.lastBackup';

// Given by app.js: reloads the calendar's data (gives back a promise).
let onChanged;

// The backup file chosen for a restore, waiting for "Sì, ripristina".
let pending = null;

// True while working (no double taps).
let busy = false;

// The reminder on the screen, if any.
let reminder = null;

/*
 * initBackup({ onChanged }) — connects the buttons and shows the reminder
 * if a backup is due.
 */
export function initBackup(options) {
  ({ onChanged } = options);
  downloadButton.addEventListener('click', () => work(downloadBackup));
  // "Ripristina": opens the phone's "choose a file" window.
  restoreButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', readChosenFile);
  restoreYes.addEventListener('click', () => work(restore));
  restoreNo.addEventListener('click', cancelRestore);
  // Every time Settings opens: fresh "last backup" line, no old question.
  settingsModal.addEventListener('show.bs.modal', () => {
    showLastBackup();
    cancelRestore();
  });
  const last = lastBackup();
  if (!last || daysBetween(last, today()) > REMINDER_DAYS) showReminder();
}

// ===========================================================================
// DOWNLOAD
// ===========================================================================

/*
 * downloadBackup() — makes the backup file and lets the phone save it.
 * How a web page "downloads" a file it made itself: it wraps the text in a
 * Blob (a file kept in memory), gets a temporary address for it
 * (URL.createObjectURL), and clicks an invisible link to it with the
 * "download" attribute, which means "save this, with this name".
 */
async function downloadBackup() {
  const data = await loadBackupData();
  const payload = { app: 'calendar', format: FORMAT, created_at: new Date().toISOString(), ...data };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `calendario-backup-${today()}.json`;
  link.click();
  // Give the browser a moment to start saving, then free the memory.
  setTimeout(() => URL.revokeObjectURL(url), 10000);

  remember(today());
  showLastBackup();
  hideReminder();
  showNotice({ icon: el('i', { className: 'bi bi-download', 'aria-hidden': 'true' }), title: t('cal.backupDone') });
}

// ===========================================================================
// RESTORE
// ===========================================================================

/*
 * readChosenFile() — after you chose a file: reads it and checks it's really
 * a calendar backup in a format we know. If not: a red message, nothing
 * changes. If yes: shows what's inside and asks for confirmation.
 */
async function readChosenFile() {
  const file = fileInput.files[0];
  fileInput.value = ''; // so choosing the same file again works too
  if (!file) return;
  let payload = null;
  try {
    payload = JSON.parse(await file.text());
  } catch {
    // not JSON at all: payload stays null
  }
  if (!isBackup(payload)) {
    showToast(t('cal.notABackup'), { danger: true });
    return;
  }
  pending = payload;
  const made = /^\d{4}-\d{2}-\d{2}/.test(payload.created_at ?? '') ? payload.created_at.slice(0, 10) : null;
  summary.textContent = t('cal.restoreSummary')
    .replace('{date}', made ? formatDate(made, { day: 'numeric', month: 'long', year: 'numeric' }) : '?')
    .replace('{events}', payload.events.length)
    .replace('{places}', payload.places.length)
    .replace('{days}', payload.days.length);
  confirmBox.hidden = false;
}

/*
 * isBackup(payload) — true if it looks like a calendar backup we understand:
 * app "calendar", format 1, and lists of places, days and events.
 * (The database checks it again, more strictly, before changing anything.)
 */
function isBackup(payload) {
  return payload !== null && typeof payload === 'object'
    && payload.app === 'calendar' && payload.format === FORMAT
    && Array.isArray(payload.places) && Array.isArray(payload.days) && Array.isArray(payload.events);
}

/*
 * restore() — "Sì, ripristina": first a backup of the current data (if that
 * fails, we stop: nothing is replaced), then the restore, then the calendar
 * reloads everything.
 */
async function restore() {
  if (!pending) return;
  await downloadBackup();
  await restoreBackup(pending);
  cancelRestore();
  await onChanged();
  showNotice({ icon: el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true' }), title: t('cal.restoreDone') });
}

/*
 * cancelRestore() — forgets the chosen file and hides the question.
 */
function cancelRestore() {
  pending = null;
  confirmBox.hidden = true;
}

// ===========================================================================
// REMINDER
// ===========================================================================

/*
 * lastBackup() / remember(date) — read / write the day of this phone's
 * last backup. Wrapped in try, because some browsers (private windows)
 * refuse localStorage: then it's simply "never".
 */
function lastBackup() {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}
function remember(date) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, date);
  } catch {
    // not available: nothing to do
  }
}

/*
 * showLastBackup() — the line "Ultimo backup su questo telefono: 1 dicembre
 * 2026" (or "mai") in Settings.
 */
function showLastBackup() {
  const last = lastBackup();
  const when = last ? formatDate(last, { day: 'numeric', month: 'long', year: 'numeric' }) : t('cal.never');
  lastLine.textContent = t('cal.lastBackup').replace('{date}', when);
}

/*
 * showReminder() — the notification "Backup da fare", with a button that downloads
 * one. It stays until closed; closed with ✕, it comes back the next time the app is
 * opened. If the download fails, it comes back at once.
 */
function showReminder() {
  reminder = showNotice({
    icon: el('i', { className: 'bi bi-archive', 'aria-hidden': 'true' }),
    title: t('cal.backupReminder'),
    actionIcon: 'bi-download',
    actionLabel: t('cal.backupNow'),
    needsOnline: true,
    onAction: async () => {
      if (!(await work(downloadBackup))) showReminder();
    },
  });
}

/*
 * hideReminder() — takes the reminder away, if it's there: a backup was just made
 * (maybe from Settings).
 */
function hideReminder() {
  reminder?.remove();
  reminder = null;
}

// ===========================================================================
// HELPER
// ===========================================================================

/*
 * work(job) — runs a download or a restore with the buttons disabled, and
 * shows a red message if it fails ("No connection…" or "Something went
 * wrong"). Nothing is replaced if any step fails.
 * Gives back true if it worked.
 */
async function work(job) {
  if (busy) return false;
  busy = true;
  const buttons = [downloadButton, restoreButton, restoreYes];
  for (const button of buttons) button.disabled = true;
  try {
    await job();
    return true;
  } catch (error) {
    showToast(t(isNetworkError(error) ? 'errOffline' : 'errGeneric'), { danger: true });
    return false;
  } finally {
    busy = false;
    for (const button of buttons) button.disabled = false;
    updateOnlineButtons();
  }
}
