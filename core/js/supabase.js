/*
 * =============================================================================
 * core/js/supabase.js — the connection to Supabase: login, logout, access check
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The one place where 00 connects to Supabase. It offers:
 *     - client         the connection itself (apps use it to read/save data)
 *     - logIn()        log in with email + password
 *     - logOut()       log out and go back to the front door
 *     - sendPasswordReset() / setNewPassword()   forgotten password (SPEC.md §2.3)
 *     - loadMyApps()   which apps of 00 the logged-in person may use
 *     - requirePage()  the check every app page runs when it opens
 *     - appUrl()       the web address of an app's page
 *   SPEC.md §2 and §3.1.
 *
 * WHO USES IT
 *   index.html (the front door) and every app page (apps/<id>/js/app.js).
 *   It uses core/js/config.js (URL + key) and core/js/apps.js (the app list).
 *
 * HOW THE SUPABASE LIBRARY GETS HERE
 *   Each HTML page loads the supabase-js library from the internet (jsDelivr)
 *   with a normal <script> tag BEFORE this file. That library puts itself in
 *   "window.supabase", which is what we use below.
 *
 * WORDS USED BELOW
 *   - "async function" / "await": talking to Supabase takes time (it goes over
 *     the internet). "await" means "wait here until the answer arrives, then
 *     continue", without freezing the page. Only allowed inside "async"
 *     functions, which always give back a "promise" (an answer that comes later).
 *   - "session": the proof that you are logged in. Supabase saves it in the
 *     browser, so you stay logged in after closing the app (SPEC.md §2.1).
 * =============================================================================
 */

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { APPS } from './apps.js';
import { withRetry } from './ui.js';

// The web address of the root folder of 00 (where index.html is), e.g.
// "https://nicoqds.github.io/00/" online or "http://localhost:8000/" when testing.
// import.meta.url is the address of THIS file (…/core/js/supabase.js), so going
// up two folders ('../../') gives the root. This works wherever 00 is hosted.
const ROOT_URL = new URL('../../', import.meta.url).href;

// true when config.js has been filled in (a real https address and a key).
export const isConfigured =
  SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

// Did we arrive here from a "reset your password" email link?
// When you tap that link, Supabase sends you to the front door with extra
// information after a "#" in the address, including "type=recovery" (or an
// error, e.g. when the link has expired). We must read it NOW, before the
// connection below is created, because supabase-js reads that information,
// logs you in with it, and then removes it from the address.
// URLSearchParams turns "a=1&b=2" into something we can ask: .get('a') → '1'.
const hashInfo = new URLSearchParams(location.hash.slice(1)); // slice(1) drops the "#"
export const isPasswordRecovery = hashInfo.get('type') === 'recovery';
export const recoveryLinkError = hashInfo.get('error_code'); // e.g. 'otp_expired', or null

// The connection to Supabase. "null" (nothing) when config.js is not filled in
// yet: the front door then shows a "not set up" message instead of crashing.
export const client = isConfigured
  ? /** @type {any} */ (window).supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/*
 * appUrl(app) — the full web address of an app's page.
 * Input: one entry of the APPS list (core/js/apps.js).
 */
export function appUrl(app) {
  return new URL(app.path, ROOT_URL).href;
}

/*
 * isNetworkError(error) — true when an error means "no connection" (as opposed
 * to e.g. a wrong password). Browsers describe it in different words:
 * "Failed to fetch" (Chrome), "NetworkError" (Firefox), "Load failed" (Safari).
 */
export function isNetworkError(error) {
  return (
    !navigator.onLine ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      String(error?.message ?? error),
    )
  );
}

/*
 * getSession() — the current login session, or null if nobody is logged in
 * (also null when config.js isn't filled in, so pages go to the front door,
 * which explains what's missing).
 */
export async function getSession() {
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session;
}

/*
 * logIn(email, password) — tries to log in.
 * Returns nothing when it worked. When it fails it "throws" an error (stops and
 * hands the problem to the caller), which index.html turns into a message.
 */
export async function logIn(email, password) {
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/*
 * logOut() — logs out on this device and goes back to the front door.
 * Called by the Logout button.
 */
export async function logOut() {
  await client.auth.signOut();
  location.replace(ROOT_URL); // replace = the back button won't return here
}

/*
 * sendPasswordReset(email) — asks Supabase to email a "reset your password"
 * link to this address. The link opens the front door of 00 (ROOT_URL), which
 * then shows the "Set new password" form.
 * For this to work, ROOT_URL must be allowed in the Supabase dashboard
 * (Authentication → URL Configuration, GUIDE.md step 2.8).
 * Note: Supabase answers "OK" even for an unknown address, on purpose, so
 * nobody can use this form to find out which emails have an account.
 */
export async function sendPasswordReset(email) {
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: ROOT_URL });
  if (error) throw error;
}

/*
 * setNewPassword(password) — saves a new password for the logged-in person.
 * Used after opening the reset link (which logs you in for this purpose).
 */
export async function setNewPassword(password) {
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}

/*
 * loadMyApps() — which apps the logged-in person may use.
 * Asks the database for the person's rows in app_access (the security rules
 * only return their OWN rows, see supabase/00-core.sql), then keeps the apps
 * this version of 00 knows about, in the order of the APPS list.
 * Returns: a list of APPS entries (empty when the person has no access at all).
 */
export async function loadMyApps() {
  const { data, error } = await client.from('app_access').select('app');
  if (error) throw error;

  // A "Set" is a list where we can quickly ask "is X in it?".
  const allowed = new Set(data.map((row) => row.app));
  return APPS.filter((app) => allowed.has(app.id));
}

/*
 * requirePage(appId) — the check every app page runs first (SPEC.md §3.1):
 *   - not logged in          → go to the front door (login);
 *   - no access to this app  → go to the landing app (or the front door, which
 *                              explains that the account is not enabled).
 * Input:   appId — the id of the page's app, e.g. 'calendar'.
 * Returns: { session, apps } when you may stay: your session and the list of
 *          apps you may use (for the ☰ menu).
 */
export async function requirePage(appId) {
  // 1. Logged in?
  const session = await getSession();
  if (!session) return leaveFor(ROOT_URL);

  // 2. Which apps may this person use? (Keeps retrying while offline, with the
  //    "No connection" banner; the page shows its loading circle meanwhile.)
  const apps = await withRetry(loadMyApps);

  // 3. Is this page's app one of them?
  if (!apps.some((app) => app.id === appId)) {
    return leaveFor(apps.length > 0 ? appUrl(apps[0]) : ROOT_URL);
  }
  return { session, apps };
}

/*
 * leaveFor(url) — moves the browser to another page.
 * Returns a promise that never finishes on purpose: the page is going away,
 * so the code that was waiting for requirePage() must not continue.
 */
function leaveFor(url) {
  location.replace(url);
  return new Promise(() => {});
}
