/*
 * =============================================================================
 * core/js/ui.js — shared screen pieces
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Things every page of 00 looks or behaves the same way for:
 *     - show / hide one "view" (part of a page) at a time
 *     - the ☰ menu: apps, language, logout (SPEC.md §3.2)
 *     - the "No connection" banner and automatic retry (SPEC.md §3.4)
 *     - buttons that change data are disabled while offline
 *     - short messages at the top of the screen ("toasts")
 *     - installing the service worker (sw.js) and the "New version" message
 *     - isOneEmoji(): checks that an emoji field holds exactly one emoji
 *
 * WHO USES IT
 *   index.html and every app page. 00 is always shown in light colours
 *   (there is no dark mode, SPEC.md §6.2).
 * =============================================================================
 */

import { lang, setLang, t } from './i18n.js';
import { appUrl, logOut, isNetworkError } from './supabase.js';

/*
 * showView(id) — shows the element with this id and hides its "sibling" views.
 * A page groups its views (login form, loading, error, ...) in one container,
 * each with class "view"; only one is visible at a time.
 * "hidden" is a standard HTML attribute that hides an element.
 */
export function showView(id) {
  const target = document.getElementById(id);
  for (const view of /** @type {NodeListOf<HTMLElement>} */ (target.parentElement.querySelectorAll(':scope > .view'))) {
    view.hidden = view !== target;
  }
}

/*
 * setPerson(me) — tells the page who is logged in ('nico', 'cri' or null).
 *   1. Sets data-person on <html>, so the CSS gives Nico his own main
 *      colours (core/css/base.css, :root[data-person="nico"]); Cri (and
 *      nobody known) keeps the blues.
 *   2. Colours the phone's top strip (clock, battery: the "theme-color")
 *      like the top bar: white (--page-bg-solid).
 *      getComputedStyle reads the colour the CSS has now chosen.
 * Called by each app page once it knows who is logged in.
 */
export function setPerson(me) {
  if (me) document.documentElement.dataset.person = me;
  const topColour = getComputedStyle(document.documentElement).getPropertyValue('--page-bg-solid').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', topColour);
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
 *   currentAppId  — the id of the app this page belongs to (marked with ✓).
 *   myApps        — the apps the person may use (from requirePage()).
 * Called by each app page once its access check has passed.
 */
export function renderMenu(currentAppId, myApps) {
  // 1. One link per app you may use, in the order of core/js/apps.js.
  //    The current one gets a ✓ and aria-current (tells screen readers "you are here").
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

  // 2. The language choices: plain texts "it" and "en", lowercase (no button look, styled
  //    in core/css/base.css). Tapping one saves the choice and reloads the page,
  //    so every text is redrawn in the new language. The chosen one is bold and
  //    in the person's colour 2 (class "active", coloured in core/css/base.css).
  const langButtons = ['it', 'en'].map((code) =>
    el('button', {
      type: 'button',
      className: `btn menu-lang p-0 ${code === lang ? 'fw-bold active' : ''}`,
      textContent: code,
      'aria-pressed': String(code === lang),
      onclick: () => {
        if (code === lang) return;
        setLang(code);
        location.reload();
      },
    }),
  );

  // 3. The whole panel: title "Menu" with a ⚙ (gear) dropdown on the right
  //    holding Logout, then the apps, then the language at the bottom.
  //    No ✕ button: the panel closes by tapping outside it (Bootstrap default).
  const panel = el(
    'div',
    {
      id: 'app-menu',
      className: 'offcanvas offcanvas-start',
      tabIndex: -1,                          // lets Bootstrap move keyboard focus into it
      'aria-labelledby': 'app-menu-title',
    },
    [
      el('div', { className: 'offcanvas-header' }, [
        // Title: the app's own icon instead of the word "Menu": only its dots,
        // no black background, painted in the logged-in person's colour 2.
        // The picture (icons/menu-dots-mask.png: white dots, rest transparent)
        // is used as a stencil in the CSS (.menu-app-icon); the colour shows
        // through the dots. role="img" + aria-label: screen readers still say "Menu".
        el('h2', { id: 'app-menu-title', className: 'offcanvas-title h5' }, [
          el('span', {
            role: 'img',
            'aria-label': t('menu'),
            className: 'menu-app-icon',
          }),
        ]),
        // ⚙ gear: a small Bootstrap dropdown (same pattern as the calendar's ⋮).
        // "ms-auto" pushes it to the right corner; "dropdown-menu-end" lines the
        // little menu up with the gear's right edge.
        el('div', { className: 'dropdown ms-auto' }, [
          el('button', {
            type: 'button',
            className: 'btn border-0 p-1',
            'data-bs-toggle': 'dropdown',         // Bootstrap: tapping opens the dropdown
            'aria-expanded': 'false',
            'aria-label': t('settings'),
          }, [el('i', { className: 'bi bi-gear', 'aria-hidden': 'true' })]),
          el('ul', { className: 'dropdown-menu dropdown-menu-end' }, [
            el('li', {}, [
              el('button', {
                type: 'button',
                className: 'dropdown-item',
                onclick: logOut,
              }, [el('i', { className: 'bi bi-box-arrow-left me-2', 'aria-hidden': 'true' }), t('logout')]),
            ]),
          ]),
        ]),
      ]),
      el('div', { className: 'offcanvas-body d-flex flex-column gap-4' }, [
        el('nav', { 'aria-label': t('apps') }, [
          el('div', { className: 'list-group' }, appLinks),
        ]),
        // Language at the bottom ("mt-auto" pushes it down; "menu-lang-row"
        // keeps it 0.8rem away from the bottom edge, core/css/base.css): "it · en" in the middle of the panel
        // ("justify-content-center"; "align-items-center" puts the dot at the
        // words' middle height). The "·" is only decoration, so screen readers
        // skip it; aria-label says "Language".
        el('div', { className: 'mt-auto menu-lang-row d-flex justify-content-center align-items-center gap-4', role: 'group', 'aria-label': t('language') }, [
          langButtons[0],
          el('span', { className: 'menu-lang-dot', textContent: '·', 'aria-hidden': 'true' }),
          langButtons[1],
        ]),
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
  for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-needs-online]'))) {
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
/** @param {string} message
 *  @param {{ actionLabel?: string, onAction?: () => void, danger?: boolean, keep?: boolean }} [options] */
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
  /** @type {any} */ (window).bootstrap.Toast.getOrCreateInstance(toast, { autohide: !keep, delay: 6000 }).show();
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

// Splits text into what you SEE as characters ("graphemes"): an emoji made
// of several invisible pieces (👍🏽, 👨‍👩‍👧, 🇮🇹) counts as one.
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/*
 * isOneEmoji(text) — true if the text (spaces around it ignored) is exactly
 * ONE emoji: one visible character, and that character is an emoji.
 * Used by the emoji fields of the calendar's event form and of the Liste
 * app's item form.
 * "\p{Extended_Pictographic}" = the emoji pictures (😀 🍽️ ❤️ …);
 * "\p{Regional_Indicator}" = the letters that make flags (🇮🇹);
 * "\u20E3" = the keycap frame of 1️⃣ #️⃣.
 */
export function isOneEmoji(text) {
  const parts = [...graphemes.segment(text.trim())];
  return parts.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(parts[0].segment);
}

registerServiceWorker();
