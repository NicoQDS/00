/*
 * =============================================================================
 * core/js/ui.js — shared screen pieces
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   Things every page of 00 looks or behaves the same way for. For now:
 *     - dark mode that follows the phone's setting (SPEC.md §6.2)
 *     - show / hide one "view" (part of a page) at a time
 *   (Coming in the next steps: the ☰ menu, messages, the offline banner.)
 *
 * WHO USES IT
 *   index.html and every app page. Just importing this file turns on dark mode.
 * =============================================================================
 */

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
