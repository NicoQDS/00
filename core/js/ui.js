/*
 * =============================================================================
 * core/js/ui.js — shared screen pieces
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Things every page of 00 looks or behaves the same way for:
 *     - light / dark mode: automatic (follows the phone) or chosen in the
 *       ☰ menu (SPEC.md §6.2)
 *     - show / hide one "view" (part of a page) at a time
 *     - the ☰ menu: apps, language, theme, logout (SPEC.md §3.2)
 *     - the "No connection" banner and automatic retry (SPEC.md §3.4)
 *     - buttons that change data are disabled while offline
 *     - short messages at the bottom of the screen ("toasts")
 *     - installing the service worker (sw.js) and the "New version" message
 *
 * WHO USES IT
 *   index.html and every app page. Just importing this file applies the
 *   light / dark choice.
 * =============================================================================
 */

import { APPS } from './apps.js';
import { lang, setLang, t } from './i18n.js';
import { appUrl, logOut, isNetworkError } from './supabase.js';

// ===========================================================================
// LIGHT / DARK MODE
// ===========================================================================

// The name under which the choice is saved in this device's localStorage
// (the same small browser storage used for the language, see core/js/i18n.js).
const THEME_KEY = '00.theme';

// The three possible choices in the ☰ menu:
//   'auto'  — follow the phone's own setting (the default)
//   'light' — always light
//   'dark'  — always dark
const THEMES = ['auto', 'light', 'dark'];

// Asks the browser whether the PHONE is in dark mode. ".matches" is true when
// it is; it also tells us when the phone switches (see below).
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

/*
 * readTheme() — the saved choice ('auto', 'light' or 'dark').
 * If nothing is saved, or localStorage is blocked (private window), it's 'auto'.
 */
function readTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEMES.includes(saved)) return saved;
  } catch {
    // localStorage not available: use the default.
  }
  return 'auto';
}

// The current choice. Changed by setTheme() when you tap a button in the menu.
let theme = readTheme();

/*
 * applyTheme() — puts Bootstrap's light or dark colours on the page.
 *
 * Bootstrap 5.3 reads the attribute data-bs-theme="light" or "dark" on the
 * <html> element. Our own colours switch too: see the [data-bs-theme="dark"]
 * block in core/css/base.css.
 * With 'auto' it uses the phone's setting; otherwise the chosen one.
 * Runs when a page opens, when you change the choice, and when the phone
 * switches mode while the app is open.
 */
function applyTheme() {
  const dark = theme === 'dark' || (theme === 'auto' && darkQuery.matches);
  document.documentElement.dataset.bsTheme = dark ? 'dark' : 'light';
}

/*
 * setTheme(newTheme) — saves a new choice ('auto', 'light' or 'dark') on this
 * device and applies it straight away (no reload needed: Bootstrap and our
 * colour variables react to the attribute immediately).
 * Called by the Theme buttons in the ☰ menu.
 */
function setTheme(newTheme) {
  theme = newTheme;
  try {
    localStorage.setItem(THEME_KEY, newTheme);
  } catch {
    // Can't save (private window): the choice lasts until the page reloads.
  }
  applyTheme();
}

// Runs as soon as a page imports this file…
applyTheme();
// …and again whenever the phone switches mode (only matters with 'auto').
// ("addEventListener" = "when this happens, run that function".)
darkQuery.addEventListener('change', applyTheme);

/*
 * showView(id) — shows the element with this id and hides its "sibling" views.
 * A page groups its views (login form, loading, error, ...) in one container,
 * each with class "view"; only one is visible at a time.
 * "hidden" is a standard HTML attribute that hides an element.
 */
export function showView(id) {
  const target = document.getElementById(id);
  for (const view of target.parentElement.querySelectorAll(':scope > .view')) {
    view.hidden = view !== target;
  }
}

/*
 * el(tag, props, children) — a small helper that creates an HTML element.
 * Example: el('a', { href: '/x', className: 'btn' }, ['Open'])
 *          makes <a href="/x" class="btn">Open</a>.
 * Inputs:
 *   tag      — the element's name ('div', 'a', 'button', ...)
 *   props    — properties to set (className, href, textContent, ...);
 *              keys starting with "data-" or "aria-" become attributes.
 *   children — elements or plain texts to put inside, in order.
 * Texts are always inserted as plain text (never as HTML), so a name like
 * "<b>" can never break the page.
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('data-') || key.startsWith('aria-')) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children); // append() accepts both elements and texts
  return node;
}

/*
 * renderMenu(currentAppId, myApps) — builds the ☰ menu panel of a page.
 *
 * The page's header has a ☰ button with
 *   data-bs-toggle="offcanvas" data-bs-target="#app-menu"
 * which tells Bootstrap: "when tapped, open the panel with id app-menu".
 * This function creates that panel (a Bootstrap "offcanvas": a panel that
 * slides in from the side; "offcanvas-start" = from the left) and adds it to
 * the page. Bootstrap does the opening, closing and animation by itself.
 *
 * Inputs:
 *   currentAppId — the id of the app this page belongs to (marked with ✓).
 *   myApps       — the apps the person may use (from requirePage()).
 * Called by each app page once its access check has passed.
 */
export function renderMenu(currentAppId, myApps) {
  // 1. One link per app you may use, in the order of core/js/apps.js.
  //    The current app gets a ✓ and aria-current (tells screen readers "you are here").
  const appLinks = myApps.map((app) => {
    const isCurrent = app.id === currentAppId;
    return el(
      'a',
      {
        href: appUrl(app),
        className: 'list-group-item list-group-item-action d-flex align-items-center gap-2 py-3',
        ...(isCurrent ? { 'aria-current': 'page' } : {}),
      },
      [
        el('i', { className: `bi ${app.icon}`, 'aria-hidden': 'true' }),
        el('span', { className: 'flex-grow-1', textContent: app.name[lang] }),
        ...(isCurrent ? [el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true' })] : []),
      ],
    );
  });

  // 2. The language buttons. Tapping one saves the choice and reloads the page,
  //    so every text is redrawn in the new language.
  //    "btn-group" shows the two buttons joined together; the active one is filled.
  const langButtons = ['it', 'en'].map((code) =>
    el('button', {
      type: 'button',
      className: `btn ${code === lang ? 'btn-primary' : 'btn-outline-primary'}`,
      textContent: code.toUpperCase(),
      'aria-pressed': String(code === lang),
      onclick: () => {
        if (code === lang) return;
        setLang(code);
        location.reload();
      },
    }),
  );

  // 2b. The theme buttons: Automatic / Light / Dark. Unlike the language,
  //     the change shows at once, so we only update which button is filled.
  const themeLabels = { auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' };
  const themeIcons = { auto: 'bi-circle-half', light: 'bi-sun', dark: 'bi-moon' };
  const themeButtons = THEMES.map((choice) =>
    el('button', {
      type: 'button',
      className: `btn ${choice === theme ? 'btn-primary' : 'btn-outline-primary'}`,
      'aria-pressed': String(choice === theme),
      onclick: () => {
        setTheme(choice);
        for (const [i, button] of themeButtons.entries()) {
          const active = THEMES[i] === choice;
          button.className = `btn ${active ? 'btn-primary' : 'btn-outline-primary'}`;
          button.setAttribute('aria-pressed', String(active));
        }
      },
    }, [
      el('i', { className: `bi ${themeIcons[choice]} me-1`, 'aria-hidden': 'true' }),
      t(themeLabels[choice]),
    ]),
  );

  // 3. The whole panel: title + close (✕) button, then apps, language, theme, logout.
  const panel = el(
    'div',
    {
      id: 'app-menu',
      className: 'offcanvas offcanvas-start',
      tabIndex: -1,                          // lets Bootstrap move keyboard focus into it
      'aria-labelledby': 'app-menu-title',
    },
    [
      el('div', { className: 'offcanvas-header border-bottom' }, [
        el('h2', { id: 'app-menu-title', className: 'offcanvas-title h5', textContent: '00' }),
        el('button', {
          type: 'button',
          className: 'btn-close',
          'data-bs-dismiss': 'offcanvas',    // Bootstrap: this button closes the panel
          'aria-label': t('close'),
        }),
      ]),
      el('div', { className: 'offcanvas-body d-flex flex-column gap-4' }, [
        el('nav', { 'aria-label': t('apps') }, [
          el('div', { className: 'list-group' }, appLinks),
        ]),
        el('div', {}, [
          el('h3', { className: 'h6 text-body-secondary', textContent: t('language') }),
          el('div', { className: 'btn-group w-100', role: 'group' }, langButtons),
        ]),
        el('div', {}, [
          el('h3', { className: 'h6 text-body-secondary', textContent: t('theme') }),
          el('div', { className: 'btn-group w-100', role: 'group' }, themeButtons),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-outline-danger mt-auto', // mt-auto pushes it to the bottom
          onclick: logOut,
        }, [el('i', { className: 'bi bi-box-arrow-left me-2', 'aria-hidden': 'true' }), t('logout')]),
      ]),
    ],
  );

  // 4. Put the panel at the end of the page (it stays hidden until opened).
  document.body.append(panel);
}

// ===========================================================================
// OFFLINE BANNER, AUTOMATIC RETRY, BUTTONS DISABLED WHILE OFFLINE
// ===========================================================================

// How often to try again while there's no connection (10 seconds, SPEC §3.4).
const RETRY_EVERY_MS = 10_000;

// The banner element. Created the first time it's needed, then reused.
let banner = null;

/*
 * setOfflineBanner(visible) — shows or hides the yellow banner
 * "No connection" at the bottom of the screen.
 * role="status" makes screen readers announce it politely.
 */
function setOfflineBanner(visible) {
  if (!banner) {
    banner = el('div', { className: 'offline-banner alert alert-warning text-center', role: 'status' }, [
      el('i', { className: 'bi bi-wifi-off me-2', 'aria-hidden': 'true' }),
      t('offlineRetrying'),
    ]);
    banner.hidden = true;
    document.body.append(banner);
  }
  banner.hidden = !visible;
}

/*
 * withRetry(task) — runs "task" (an async function that loads data) and, if it
 * fails because there's no connection, keeps trying again until it works:
 *   - shows the "No connection" banner;
 *   - tries again as soon as the phone says it's back online (the browser's
 *     "online" event), and also every 10 seconds just in case;
 *   - when it finally works: hides the banner and gives back the result.
 * If it fails for another reason (not the connection), it stops and passes the
 * error on to the caller.
 *
 * Input:   task — e.g. () => loadMyApps()
 * Returns: whatever "task" returns, once it has worked.
 * Used by: requirePage() and every page that loads data. Meanwhile the page
 *          keeps showing its grey "ghost" placeholders.
 */
export function withRetry(task) {
  // "new Promise((resolve, reject) => ...)" creates an answer-that-comes-later
  // by hand: we call resolve(result) when done, or reject(error) on failure.
  return new Promise((resolve, reject) => {
    let running = false; // true while an attempt is in progress (avoid overlaps)
    let timer = null;

    // stop(): no more retries (remove the timer and the "online" listener).
    const stop = () => {
      clearInterval(timer);
      window.removeEventListener('online', attempt);
    };

    // attempt(): one try.
    async function attempt() {
      if (running) return;
      running = true;

      // If the phone already knows it's offline, show the banner right away.
      // (Otherwise we'd only find out when the request fails, which takes
      // several seconds: the Supabase library quietly retries a few times
      // before giving up.)
      if (!navigator.onLine) setOfflineBanner(true);

      try {
        const result = await task();
        stop();
        setOfflineBanner(false);
        resolve(result);
      } catch (error) {
        if (isNetworkError(error)) {
          // No connection: show the banner and wait for the next try.
          setOfflineBanner(true);
          if (!timer) {
            timer = setInterval(attempt, RETRY_EVERY_MS);
            window.addEventListener('online', attempt);
          }
        } else {
          // A different problem: retrying won't help.
          stop();
          setOfflineBanner(false);
          reject(error);
        }
      } finally {
        running = false;
      }
    }

    attempt();
  });
}

/*
 * Buttons that change data (Save, Delete, ...) get the attribute
 * data-needs-online in the HTML. While the phone is offline they're disabled,
 * so nothing can be "saved" into the void (SPEC.md §3.4).
 * The browser fires "offline" and "online" events when the connection changes;
 * navigator.onLine is true when it thinks we're online.
 */
export function updateOnlineButtons() {
  for (const button of document.querySelectorAll('[data-needs-online]')) {
    button.disabled = !navigator.onLine;
  }
}
window.addEventListener('online', updateOnlineButtons);
window.addEventListener('offline', updateOnlineButtons);

// ===========================================================================
// TOASTS (short messages) AND THE "NEW VERSION" MESSAGE
// ===========================================================================

/*
 * showToast(message, options) — shows a short message at the top of the
 * screen (a Bootstrap "toast"), optionally with a button.
 * Inputs:
 *   message            — the text to show.
 *   options.actionLabel — text of an optional button (e.g. 'Reload', 'Undo').
 *   options.onAction    — what happens when the button is tapped.
 *   options.danger      — true for an error (red).
 *   options.keep        — true to keep it until closed (otherwise it hides
 *                         itself after a few seconds).
 * Used for errors when saving, "Undo" after moving an event, "New version".
 */
export function showToast(message, { actionLabel, onAction, danger = false, keep = false } = {}) {
  // 1. The container that holds the toasts (created once), at the TOP of the
  //    screen: panels like the calendar's day sheet slide up from the bottom,
  //    and a message there would cover their buttons.
  let container = document.getElementById('toast-area');
  if (!container) {
    container = el('div', { id: 'toast-area', className: 'toast-container position-fixed top-0 start-50 translate-middle-x p-3' });
    document.body.append(container);
  }

  // 2. The toast itself: the message, an optional action button, a close ✕.
  const toast = el('div', {
    className: `toast align-items-center border-0 ${danger ? 'text-bg-danger' : 'text-bg-dark'}`,
    role: danger ? 'alert' : 'status',
    'aria-live': danger ? 'assertive' : 'polite',
  }, [
    el('div', { className: 'd-flex align-items-center' }, [
      el('div', { className: 'toast-body flex-grow-1', textContent: message }),
      ...(actionLabel
        ? [el('button', {
            type: 'button',
            className: 'btn btn-sm btn-light me-2',
            textContent: actionLabel,
            'data-bs-dismiss': 'toast',
            onclick: onAction,
          })]
        : []),
      el('button', {
        type: 'button',
        className: 'btn-close btn-close-white me-2',
        'data-bs-dismiss': 'toast',
        'aria-label': t('close'),
      }),
    ]),
  ]);
  container.append(toast);

  // 3. Let Bootstrap show it; remove it from the page once it's hidden again.
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  window.bootstrap.Toast.getOrCreateInstance(toast, { autohide: !keep, delay: 6000 }).show();
}

/*
 * registerServiceWorker() — installs sw.js (the file that makes 00 work as a
 * phone app and offline; see the comments in sw.js) and handles updates:
 *   1. when a new version has been downloaded, show
 *      "New version available — Reload";
 *   2. on "Reload": tell the new version to take over, then reload the page.
 * Runs once on every page (just below).
 */
function registerServiceWorker() {
  // Old browsers without service workers: 00 still works, just not offline.
  if (!('serviceWorker' in navigator)) return;

  // sw.js is in the root folder of 00 (two folders up from core/js/).
  const swUrl = new URL('../../sw.js', import.meta.url);
  let userAskedReload = false;

  // offerUpdate(worker): show the message; on tap, ask "worker" to take over.
  const offerUpdate = (worker) => {
    showToast(t('updateAvailable'), {
      actionLabel: t('reload'),
      keep: true,
      onAction: () => {
        userAskedReload = true;
        worker.postMessage('SKIP_WAITING');
      },
    });
  };

  navigator.serviceWorker.register(swUrl).then((registration) => {
    // A new version may already be waiting (downloaded during an earlier visit).
    if (registration.waiting && navigator.serviceWorker.controller) {
      offerUpdate(registration.waiting);
    }
    // Or one may be found while the page is open.
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        // "installed" + a current controller = an UPDATE (not the very first install).
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          offerUpdate(worker);
        }
      });
    });
    // The installed phone app can stay open for days: check for a new version
    // every time it comes back to the screen.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update();
    });
  });

  // The new version has taken over: reload so the page uses its files.
  // (Only after the user tapped Reload, never by surprise.)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userAskedReload) location.reload();
  });
}

registerServiceWorker();
