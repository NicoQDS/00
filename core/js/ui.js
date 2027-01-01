/*
 * =============================================================================
 * core/js/ui.js — shared screen pieces
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Things every page of 00 looks or behaves the same way for:
 *     - show / hide one "view" (part of a page) at a time
 *     - the ☰ menu: apps, language, UI colours, logout (SPEC.md §3.2)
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
 * The menu's UI row (cri | nico) can choose the other person's colours
 * on this device: that choice, if saved, is used instead of "me".
 * Called by each app page once it knows who is logged in.
 */

// Where the UI row's choice ('cri' or 'nico') is saved in the browser's
// localStorage (per device, like the language, core/js/i18n.js).
const UI_KEY = '00.ui';

/*
 * readUi() — the saved colour-set choice, 'cri' or 'nico', or null if none.
 * try/catch: some browsers (private windows) block localStorage.
 */
function readUi() {
  try {
    const saved = localStorage.getItem(UI_KEY);
    if (saved === 'cri' || saved === 'nico') return saved;
  } catch {
    // localStorage not available: no choice.
  }
  return null;
}

export function setPerson(me) {
  // The colour set chosen in the menu's UI row (cri | nico) wins over the
  // logged-in person; with no choice saved, the person's own colours.
  const colours = readUi() ?? me;
  if (colours) document.documentElement.dataset.person = colours;
  // Mark the chosen part of the menu's cri | nico switch (colour 2, not bold),
  // now that we know which set is shown (the menu is built before this runs).
  for (const button of document.querySelectorAll('#app-menu .menu-ui')) {
    const chosen = button.dataset.code === colours;
    button.classList.toggle('active', chosen);
    button.setAttribute('aria-pressed', String(chosen));
  }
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
  const appLink = (app) => {
    const isCurrent = app.id === currentAppId;
    return el(
      'a',
      {
        href: appUrl(app),
        'data-app': app.id,
        className: 'list-group-item list-group-item-action d-flex align-items-center gap-3',
        ...(isCurrent ? { 'aria-current': 'page' } : {}),
      },
      [
        el('i', { className: `bi ${app.icon}`, 'aria-hidden': 'true' }),
        el('span', { className: 'flex-grow-1 menu-app-name', textContent: app.name[lang] }),
        ...(isCurrent ? [el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true' })] : []),
      ],
    );
  };

  // 1b. The parts of the menu with apps: "Utilities", then "Finance" (each app's
  //     "group" in core/js/apps.js). Each part is a line, its title in the
  //     person's colour 2, then its apps: laid out like "Settings" below (same
  //     line, same title, same spaces; core/css/base.css). A part with no apps
  //     you may use isn't shown.
  const appSections = ['utilities', 'finance']
    .map((group) => ({ group, apps: myApps.filter((app) => app.group === group) }))
    .filter(({ apps }) => apps.length > 0)
    .map(({ group, apps }) =>
      el('div', { className: 'd-flex flex-column' }, [
        el('hr', { className: 'menu-section-line mt-0 mb-2' }),
        el('div', { className: 'menu-section-title mb-2', textContent: t(group) }),
        el('nav', { 'aria-label': t(group) }, [
          el('div', { className: 'list-group' }, apps.map(appLink)),
        ]),
      ]),
    );

  // 2. The language choices "it" and "en": the two parts of a small
  //    two-part switch on the right of the Language row (styled in
  //    core/css/base.css). Tapping one saves the choice and reloads the page,
  //    so every text is redrawn in the new language. The chosen one is
  //    in the person's colour 2 (not bold) (class "active", coloured in core/css/base.css).
  const langButtons = ['it', 'en'].map((code) =>
    el('button', {
      type: 'button',
      className: `btn menu-lang ${code === lang ? 'active' : ''}`,
      textContent: code,
      'aria-pressed': String(code === lang),
      onclick: () => {
        if (code === lang) return;
        setLang(code);
        location.reload();
      },
    }),
  );

  // 2b. The UI choices "cri" and "nico", built like the language ones (same
  //     look: class menu-lang). Which one is chosen is marked later by
  //     setPerson(), because only then is the logged-in person known.
  const uiButtons = ['cri', 'nico'].map((code) =>
    el('button', {
      type: 'button',
      className: 'btn menu-lang menu-ui',
      // The buttons say the colour, in the chosen language (core/js/i18n.js):
      // blu / blue = Cri's set, verde / green = Nico's;
      // data-code keeps the saved code, 'cri' or 'nico'.
      textContent: t(code === 'cri' ? 'uiBlue' : 'uiGreen'),
      'data-code': code,
      'aria-pressed': 'false',
      onclick: () => {
        try {
          localStorage.setItem(UI_KEY, code);
        } catch {
          // Can't save (private window): nothing changes.
        }
        location.reload();
      },
    }),
  );

  // 3. The whole panel: title (the 00 icon), then the apps in their parts, then at the
  //    bottom a line, "log out" and the language.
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
      ]),
      el('div', { className: 'offcanvas-body d-flex flex-column gap-3' }, [
        // Under the icon: the apps, in their parts (1b above).
        ...appSections,
        // At the very bottom of the panel ("mt-auto": the empty space goes above
        // it; on a short screen it just follows the apps, and the panel scrolls):
        // a full-width line (core/css/base.css, .menu-section-line), the word
        // "Settings" in the person's colour 2, then the Language row, then "Log out".
        el('div', { className: 'd-flex flex-column mt-auto' }, [
          el('hr', { className: 'menu-section-line mt-0 mb-2' }),
          el('div', { className: 'menu-section-title mb-2', textContent: t('settings') }),
          el('div', { className: 'list-group' }, [
            // Language: a row like the app names (icon + word), with the
            // it | en switch on the right ("btn-group": two joined buttons).
            el('div', { className: 'list-group-item d-flex align-items-center gap-3' }, [
              el('i', { className: 'bi bi-translate', 'aria-hidden': 'true' }),
              el('span', { className: 'flex-grow-1', textContent: t('language') }),
              el('div', { className: 'btn-group btn-group-sm', role: 'group', 'aria-label': t('language') }, langButtons),
            ]),
            // UI: the same kind of row, with a blue | green switch (Cri's or Nico's colours): which
            // person's colour set this device shows. Tapping one saves it and
            // reloads; setPerson() above then uses it and marks it as chosen.
            el('div', { className: 'list-group-item d-flex align-items-center gap-3' }, [
              el('i', { className: 'bi bi-palette', 'aria-hidden': 'true' }),
              el('span', { className: 'flex-grow-1', textContent: t('ui') }),
              el('div', { className: 'btn-group btn-group-sm', role: 'group', 'aria-label': t('ui') }, uiButtons),
            ]),
            // Log out: looks like the app names above (same list style, icon + text).
            el('button', {
              type: 'button',
              className: 'list-group-item list-group-item-action d-flex align-items-center gap-3',
              onclick: logOut,
            }, [
              el('i', { className: 'bi bi-box-arrow-left', 'aria-hidden': 'true' }),
              el('span', { textContent: t('logout') }),
            ]),
          ]),
        ]),
      ]),
    ],
  );

  // 4. Put the panel at the end of the page (it stays hidden until opened).
  document.body.append(panel);

  // 5. CHF-EUR's signal: a circle after its name when it's yellow or green
  //    (apps/chfeur/js/menu-signal.js). Loaded afterwards, so the page doesn't wait
  //    for it. The CHF-EUR page draws it by itself. If it fails: just no circle.
  if (currentAppId !== 'chfeur' && myApps.some((app) => app.id === 'chfeur')) {
    import('../../apps/chfeur/js/menu-signal.js').then((file) => file.startMenuSignal()).catch(() => {});
  }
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
 *          keeps showing its loading circle.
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
 * Returns the message's element (it leaves the page when closed).
 * The notifications ("New version", CHF-EUR's green signal, backup done) use showNotice(),
 * below.
 * Used for errors when saving, "Undo" after moving an event.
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
  return toast;
}

/*
 * showNotice({ icon, title, actionIcon, actionLabel, onAction }) — shows a NOTIFICATION:
 * a low white pill at the top of the screen (look: core/css/base.css, .notice). It
 * stays until closed; without a button it's only an information, and hides itself after
 * a few seconds.
 * Inputs:
 *   icon        — the element at the left (an icon or a circle);
 *   title       — the text, short: it stays on one line;
 *   actionIcon  — the button's icon: a Bootstrap Icons name, e.g. 'bi-arrow-clockwise'
 *                 (left out = no button, and the next two aren't needed);
 *   actionLabel — the button's name, read only by screen readers;
 *   onAction    — what happens when the button is tapped.
 * Returns the notification's element (it leaves the page when closed).
 * Used for "New version" (below), CHF-EUR's green signal
 * (apps/chfeur/js/menu-signal.js) and the calendar's backup (apps/calendar/js/backup.js).
 */
/** @param {{ icon: HTMLElement, title: string, actionIcon?: string, actionLabel?: string, onAction?: () => void }} options */
export function showNotice({ icon, title, actionIcon, actionLabel, onAction }) {
  // 1. The container (created once), at the top of the screen (core/css/base.css).
  let container = document.getElementById('notice-area');
  if (!container) {
    container = el('div', { id: 'notice-area', className: 'toast-container' });
    document.body.append(container);
  }

  // 2. The notification: icon, text, button, ✕.
  const notice = el('div', { className: 'toast notice', role: 'status', 'aria-live': 'polite' }, [
    el('span', { className: 'notice-icon' }, [icon]),
    el('span', { className: 'notice-title', textContent: title }),
    ...(actionIcon
      ? [el('button', {
          type: 'button',
          className: 'btn notice-action',
          'aria-label': actionLabel,
          'data-bs-dismiss': 'toast',
          onclick: onAction,
        }, [el('i', { className: `bi ${actionIcon}`, 'aria-hidden': 'true' })])]
      : []),
    el('button', { type: 'button', className: 'btn notice-close', 'data-bs-dismiss': 'toast', 'aria-label': t('close') }, [
      el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }),
    ]),
  ]);
  container.append(notice);

  // 3. Let Bootstrap show it; remove it from the page once it's hidden again.
  notice.addEventListener('hidden.bs.toast', () => notice.remove());
  /** @type {any} */ (window).bootstrap.Toast.getOrCreateInstance(notice, { autohide: !actionIcon, delay: 6000 }).show();
  return notice;
}

/*
 * registerServiceWorker() — installs sw.js (the file that makes 00 work as a
 * phone app and offline; see the comments in sw.js) and handles updates:
 *   1. when a new version has been downloaded, show
 *      "New version — Reload";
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
    showNotice({
      icon: el('i', { className: 'bi bi-stars', 'aria-hidden': 'true' }), // stars = something new
      title: t('updateAvailable'),
      actionIcon: 'bi-arrow-clockwise',
      actionLabel: t('reload'),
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
