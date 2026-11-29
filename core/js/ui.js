/*
 * =============================================================================
 * core/js/ui.js — shared screen pieces
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Things every page of 00 looks or behaves the same way for:
 *     - dark mode that follows the phone's setting (SPEC.md §6.2)
 *     - show / hide one "view" (part of a page) at a time
 *     - the ☰ menu: apps, language, logout (SPEC.md §3.2)
 *     - the "No connection — retrying…" banner and automatic retry (SPEC.md §3.4)
 *     - buttons that change data are disabled while offline
 *   (Coming in the next step: the "new version" message.)
 *
 * WHO USES IT
 *   index.html and every app page. Just importing this file turns on dark mode.
 * =============================================================================
 */

import { APPS } from './apps.js';
import { lang, setLang, t } from './i18n.js';
import { appUrl, logOut, isNetworkError } from './supabase.js';

/*
 * applyTheme() — sets Bootstrap's light or dark colours to match the phone.
 *
 * Bootstrap 5.3 reads the attribute data-bs-theme="light" or "dark" on the
 * <html> element. matchMedia('(prefers-color-scheme: dark)') asks the browser
 * whether the phone is in dark mode. ".matches" is true when it is.
 * Our own colours switch too: see the [data-bs-theme="dark"] block in
 * core/css/base.css.
 */
function applyTheme() {
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  // Set it now…
  const set = () => {
    document.documentElement.dataset.bsTheme = darkQuery.matches ? 'dark' : 'light';
  };
  set();

  // …and again whenever the phone switches mode while the app is open.
  // ("addEventListener" = "when this happens, run that function".)
  darkQuery.addEventListener('change', set);
}

// Runs as soon as a page imports this file.
applyTheme();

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

  // 3. The whole panel: title + close (✕) button, then apps, language, logout.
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
 * "No connection — retrying…" at the bottom of the screen.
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
 *   - shows the "No connection — retrying…" banner;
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
