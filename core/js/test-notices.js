/*
 * =============================================================================
 * core/js/test-notices.js — the menu's "Test notifications"
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Shows one notification of each kind, to check how they look. They're only
 *   examples: their buttons close them and do nothing else (no reload, no backup,
 *   nothing saved).
 *
 * HOW IT FITS WITH THE OTHER FILES
 *   core/js/ui.js loads it when "Test notifications" is tapped (☰ menu, Settings).
 *   The look is showNotice() in ui.js. When you add or change a real notification,
 *   change its example here too.
 * =============================================================================
 */

import { t, formatDate } from './i18n.js';
import { today } from './dates.js';
import { el, showNotice, showToast } from './ui.js';
import '../../apps/calendar/js/strings.js'; // the texts of the calendar's notifications
import '../../apps/chfeur/js/strings.js';   // and of CHF-EUR's

let shown = []; // the examples of the last test

// An icon of Bootstrap Icons, e.g. icon('bi-stars').
const icon = (name) => el('i', { className: `bi ${name}`, 'aria-hidden': 'true' });

/*
 * testNotices() — shows the examples. Those of an earlier test still on the screen
 * are taken away first, so they don't pile up.
 */
export function testNotices() {
  for (const notice of shown) notice.remove();
  const day = formatDate(today(), { weekday: 'short', day: 'numeric', month: 'short' });
  shown = [
    // With a button: they stay until closed.
    showNotice({ icon: icon('bi-stars'), title: t('updateAvailable'), actionIcon: 'bi-arrow-clockwise', actionLabel: t('reload') }),
    showNotice({
      icon: el('span', { className: 'ce-signal', 'data-level': 'high', 'aria-hidden': 'true' }),
      title: t('ce.signalGreen'), actionIcon: 'bi-arrow-right', actionLabel: t('ce.open'),
    }),
    showNotice({ icon: icon('bi-archive'), title: t('cal.backupReminder'), actionIcon: 'bi-download', actionLabel: t('cal.backupNow'), needsOnline: true }),
    // These hide themselves after a few seconds.
    showNotice({ icon: icon('bi-calendar-check'), title: t('cal.moved').replace('{date}', day), actionIcon: 'bi-arrow-counterclockwise', actionLabel: t('cal.undo'), keep: false }),
    showNotice({ icon: icon('bi-download'), title: t('cal.backupDone') }),
    showNotice({ icon: icon('bi-check-lg'), title: t('cal.restoreDone') }),
    showToast(t('errOffline'), { danger: true }),
  ];
}
