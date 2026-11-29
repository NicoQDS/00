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
 *   (Coming in the next steps: messages, the offline banner.)
 *
 * WHO USES IT
 *   index.html and every app page. Just importing this file turns on dark mode.
 * =============================================================================
 */

import { APPS } from './apps.js';
import { lang, setLang, t } from './i18n.js';
import { appUrl, logOut } from './supabase.js';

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
