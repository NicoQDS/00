/*
 * =============================================================================
 * sw.js — the SERVICE WORKER of 00
 * =============================================================================
 *
 *   ┌──────────────────────────────────────────────────────────────────────┐
 *   │  INCREASE APP_VERSION (just below) EVERY TIME YOU PUBLISH A CHANGE,  │
 *   │  of any app. That's what makes the phones get the new version.       │
 *   │  (GUIDE.md Part 5.)                                                  │
 *   └──────────────────────────────────────────────────────────────────────┘
 *
 * WHAT IS A SERVICE WORKER?
 *   A small script the browser keeps installed in the background for our site.
 *   It sits between the app and the internet: every time a page asks for a
 *   file, the service worker can answer from its own saved copies (a "cache")
 *   or fetch it from the internet. This is what lets 00:
 *     - be installed on the phone's home screen like a normal app;
 *     - open even without a connection (showing the ghost screen + banner);
 *     - tell you when a new version has been published.
 *   SPEC.md §3.3. It is registered by core/js/ui.js (on every page).
 *
 * HOW IT ANSWERS REQUESTS
 *   - Our own files (HTML, CSS, JS, icons): "network first" — get the newest
 *     version from the internet; only if that fails (offline), use the saved
 *     copy. So a change is visible as soon as it's online.
 *   - Libraries from jsDelivr: "cache first" — they have a fixed version number
 *     in their address and never change, so the saved copy is always right.
 *   - Supabase (the data): never touched here; data is always live.
 *
 * HOW UPDATES WORK
 *   The browser checks this file regularly. When it changes (APP_VERSION goes
 *   up), the browser installs the new service worker next to the old one. The
 *   page then shows "New version available — Reload" (core/js/ui.js). Tapping
 *   it switches to the new one and deletes the old saved copies.
 *
 * NOTE: a service worker can't use "import" from our other files, and it has no
 * page (no document, no window); it works only with requests and caches.
 * =============================================================================
 */

// The version of 00. Increase it on every release, e.g. '1.0.0' → '1.0.1'.
const APP_VERSION = '1.0.0';

// The name of this version's cache (its box of saved copies).
const CACHE_NAME = `00-v${APP_VERSION}`;

// The files saved in advance when this version is installed (the "shell" of
// every app), so 00 can start offline. Paths are relative to this file.
// When you add an app or a file, add it here too (SPEC.md §9).
const SHELL_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'core/css/base.css',
  'core/js/config.js',
  'core/js/apps.js',
  'core/js/supabase.js',
  'core/js/ui.js',
  'core/js/i18n.js',
  'core/js/dates.js',
  // Calendar
  'apps/calendar/',
  'apps/calendar/index.html',
  'apps/calendar/calendar.css',
  'apps/calendar/js/app.js',
  'apps/calendar/js/db.js',
  'apps/calendar/js/event-form.js',
  'apps/calendar/js/holidays.js',
  'apps/calendar/js/strings.js',
  'apps/calendar/js/search.js',
  'apps/calendar/js/settings.js',
  'apps/calendar/js/backup.js',
  // Libraries (same addresses as in the HTML pages)
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.2/font/bootstrap-icons.min.css',
  // The icon font file, with the exact address the icons' CSS asks for.
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.2/font/fonts/bootstrap-icons.woff2?e34853135f9e39acf64315236852cd5a',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js',
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.7/Sortable.min.js',
  // The Montserrat font: its CSS, and the font file for our alphabet ("latin",
  // which includes à è é ì ò ù). The CSS asks for this file by itself.
  'https://cdn.jsdelivr.net/npm/@fontsource-variable/montserrat@5.2.8/index.css',
  'https://cdn.jsdelivr.net/npm/@fontsource-variable/montserrat@5.2.8/files/montserrat-latin-wght-normal.woff2',
];

/*
 * INSTALL — runs once when this version of the service worker is installed.
 * Downloads and saves every shell file. cache: 'reload' makes sure we get fresh
 * copies from the internet, not old ones from the browser's normal cache.
 * event.waitUntil(...) tells the browser "not finished until this is done".
 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(SHELL_FILES.map((url) => new Request(url, { cache: 'reload' }))),
    ),
  );
  // We don't take over immediately: the page asks the user first ("Reload"),
  // and then sends us the message 'SKIP_WAITING' (see below).
});

/*
 * MESSAGE — the page tells us "the user tapped Reload: take over now".
 */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

/*
 * ACTIVATE — runs when this version takes over.
 * Deletes the caches of older versions (any cache name that isn't ours), then
 * starts controlling the open pages right away (clients.claim()).
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

/*
 * FETCH — runs for every file request made by our pages.
 * Decides where the answer comes from (see "HOW IT ANSWERS REQUESTS" above).
 */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only "GET" requests (reading files) are cached. Everything else (e.g.
  // saving data), and all Supabase requests, go straight to the internet.
  if (request.method !== 'GET') return;
  if (url.hostname.endsWith('supabase.co')) return;

  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  } else if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(cacheFirst(request));
  }
  // Anything else: not handled, the browser fetches it normally.
});

/*
 * networkFirst(request) — try the internet; save a copy of what we get;
 * if offline, answer with the saved copy.
 * cache: 'no-cache' = always ask the server whether the file changed. Without
 * it, the browser may answer from its own short-term memory with an OLD copy
 * (which we'd then save), so a new version would show up only minutes later.
 * If the file didn't change, the server just says "unchanged" (fast).
 * (We pass request.url, the address, because a page request can't be copied
 * with different options.)
 * ignoreSearch: a saved page also matches when its address has extra "?…"
 * parts (e.g. "index.html?x=1").
 */
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    if (response.ok) cache.put(request, response.clone()); // clone: a response can be read only once
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error; // nothing saved either: let the page see the failure
  }
}

/*
 * cacheFirst(request) — answer with the saved copy if we have one; otherwise
 * fetch it from the internet and save it for next time. Used for libraries,
 * whose content never changes for a given version number (incl. the icon font
 * file, which the icons' CSS requests by itself).
 */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}
