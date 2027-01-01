/*
 * =============================================================================
 * core/js/i18n.js — language (Italian / English) and the shared texts
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   ("i18n" is a common short name for "internationalisation": 18 letters
 *    between the i and the n.)
 *   - Remembers which language is chosen (Italian by default) on this device.
 *   - Holds the texts shared by every page (login, menu, errors, ...) in both
 *     languages.
 *   - Lets each app add its own texts (e.g. apps/calendar/js/strings.js).
 *   - Fills in the texts of the HTML page in the chosen language.
 *   SPEC.md §3.5.
 *
 * WHO USES IT
 *   Every page's JavaScript (index.html, apps/<id>/js/app.js) and core/js/ui.js.
 *
 * HOW TO TRANSLATE A PIECE OF HTML
 *   Put data-i18n="someKey" on the element: applyTranslations() replaces its text
 *   with the text of "someKey" in the current language.
 *   For a button with only an icon, use data-i18n-aria="someKey": the text then
 *   goes into its aria-label (what screen readers read aloud).
 *   For the grey hint inside an empty field, use data-i18n-placeholder="someKey".
 *
 * HOW TO CHANGE THE DEFAULT LANGUAGE
 *   Change DEFAULT_LANG below to 'en'.
 * =============================================================================
 */

import { toDisplayDate } from './dates.js';

// The language used when none has been chosen yet on this device.
const DEFAULT_LANG = 'it';

// The name under which the choice is saved in the browser's "localStorage"
// (a small storage space each website gets in the browser, which survives
// closing the app; it's per device, so each phone remembers its own choice).
const STORAGE_KEY = '00.lang';

/*
 * readLang() — reads the saved language choice.
 * Returns 'it' or 'en'. Runs once, when this file is first loaded.
 * "try { } catch { }" = "try this; if it fails, do that instead": some browsers
 * (e.g. private windows) block localStorage and would otherwise crash the page.
 */
function readLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'it' || saved === 'en') return saved;
  } catch {
    // localStorage not available: just use the default.
  }
  return DEFAULT_LANG;
}

// The current language, 'it' or 'en'. Other files read it with: import { lang }.
export const lang = readLang();

/*
 * setLang(newLang) — saves a new language choice ('it' or 'en') on this device.
 * Called from the ☰ menu. The page then reloads, so every text is redrawn in
 * the new language.
 */
export function setLang(newLang) {
  try {
    localStorage.setItem(STORAGE_KEY, newLang);
  } catch {
    // Can't save (private window): the choice will only last until reload.
  }
}

/*
 * locale() — the language code the browser's date formatter needs:
 * 'it-IT' (Italian, Italy) or 'en-GB' (English, UK: day before month).
 * Used when showing day and month names (Intl.DateTimeFormat).
 */
function locale() {
  return lang === 'en' ? 'en-GB' : 'it-IT';
}

/*
 * formatDate(date, options) — writes a day ("YYYY-MM-DD") as text in the
 * current language, e.g. "lun 5 gen 2026" or "Mon, 5 Jan 2026".
 *
 * Inputs:
 *   date    — a day string, e.g. "2026-01-05".
 *   options — which parts to show, in the format of the browser's built-in
 *             date formatter (Intl.DateTimeFormat). Examples:
 *               { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
 *               { month: 'long', year: 'numeric' }   → "gennaio 2026"
 * Returns: the text, all in small letters (e.g. "lun 5 gen 2026", "gennaio 2026").
 *
 * timeZone: 'UTC' must match core/js/dates.js (toDisplayDate), so the day
 * shown is always exactly the day given, wherever the phone is.
 * Used by the calendar's day list (the date on each row).
 */
export function formatDate(date, options) {
  return new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' })
    .format(toDisplayDate(date))
    .toLowerCase(); // English writes "Mon, 5 Jan": we want "mon, 5 jan" too
}

// The shared texts. Each key has the same name in both languages.
// To change a text, edit it here (in both languages).
const strings = {
  it: {
    loading: 'Caricamento…',
    email: 'Email',
    password: 'Password',
    login: 'Accedi',
    logout: 'Log out',    // English in Italian too (user's choice)
    settings: 'Impostazioni',
    errInvalidLogin: 'Email o password errati.',
    errOffline: 'Nessuna connessione. Riprova quando sei online.',
    errGeneric: 'Qualcosa è andato storto. Riprova.',
    notConfiguredTitle: 'Supabase non è configurato',
    notConfiguredText: 'Inserisci Project URL e chiave in core/js/config.js (GUIDE.md, passo 2.7).',
    blockedTitle: 'Account non abilitato',
    blockedText: 'Questo account non ha accesso a nessuna app di 00. Chiedi di essere aggiunto (GUIDE.md, passo 2.5).',
    menu: 'Menu',
    close: 'Chiudi',
    utilities: 'Strumenti',   // the two titles over the apps in the ☰ menu
    finance: 'Finanze',
    language: 'Lingua',
    ui: 'UI',
    uiBlue: 'blu',
    uiGreen: 'verde',
    updateAvailable: 'Nuova versione',
    updateDetail: 'Pronta da installare',
    reload: 'Ricarica',
    offlineRetrying: 'Nessuna connessione',
    forgotPassword: 'Password dimenticata?',
    forgotTitle: 'Reimposta la password',
    forgotText: 'Inserisci la tua email: ti mandiamo un link per scegliere una nuova password.',
    sendLink: 'Invia link',
    backToLogin: 'Torna al login',
    resetSent: 'Se l\'indirizzo è registrato, riceverai a breve un\'email con il link. Controlla anche lo spam.',
    newPasswordTitle: 'Scegli una nuova password',
    newPassword: 'Nuova password',
    confirmPassword: 'Ripeti la password',
    savePassword: 'Salva password',
    errPasswordShort: 'La password deve avere almeno 8 caratteri.',
    errPasswordMismatch: 'Le due password non coincidono.',
    errLinkExpired: 'Il link non è valido o è scaduto. Richiedine uno nuovo.',
    errTooManyEmails: 'Troppe email inviate. Riprova tra un\'ora, o reimposta la password dal pannello di Supabase (GUIDE.md).',
  },
  en: {
    loading: 'Loading…',
    email: 'Email',
    password: 'Password',
    login: 'Log in',
    logout: 'Log out',
    settings: 'Settings',
    errInvalidLogin: 'Wrong email or password.',
    errOffline: 'No connection. Try again when you are online.',
    errGeneric: 'Something went wrong. Please try again.',
    notConfiguredTitle: 'Supabase is not set up',
    notConfiguredText: 'Fill in the Project URL and key in core/js/config.js (GUIDE.md, step 2.7).',
    blockedTitle: 'Account not enabled',
    blockedText: 'This account has no access to any app of 00. Ask to be added (GUIDE.md, step 2.5).',
    menu: 'Menu',
    close: 'Close',
    utilities: 'Utilities',   // the two titles over the apps in the ☰ menu
    finance: 'Finance',
    language: 'Language',
    ui: 'UI',
    uiBlue: 'blue',
    uiGreen: 'green',
    updateAvailable: 'New version',
    updateDetail: 'Ready to install',
    reload: 'Reload',
    offlineRetrying: 'No connection',
    forgotPassword: 'Forgot password?',
    forgotTitle: 'Reset your password',
    forgotText: 'Enter your email: we\'ll send you a link to choose a new password.',
    sendLink: 'Send link',
    backToLogin: 'Back to login',
    resetSent: 'If the address is registered, you\'ll soon get an email with the link. Check your spam folder too.',
    newPasswordTitle: 'Choose a new password',
    newPassword: 'New password',
    confirmPassword: 'Repeat the password',
    savePassword: 'Save password',
    errPasswordShort: 'The password must have at least 8 characters.',
    errPasswordMismatch: 'The two passwords don\'t match.',
    errLinkExpired: 'The link is invalid or has expired. Ask for a new one.',
    errTooManyEmails: 'Too many emails sent. Try again in an hour, or reset the password from the Supabase dashboard (GUIDE.md).',
  },
};

/*
 * addStrings(more) — adds an app's own texts to the shared ones.
 * Input: an object shaped like { it: { key: 'text', ... }, en: { ... } }.
 * Called once by each app's strings file (e.g. apps/calendar/js/strings.js).
 * Tip: start app keys with the app's id (e.g. 'cal.today') so they never clash.
 */
export function addStrings(more) {
  Object.assign(strings.it, more.it);
  Object.assign(strings.en, more.en);
}

/*
 * t(key) — "translate": returns the text for "key" in the current language.
 * If the English text is missing it falls back to Italian, and if the key
 * doesn't exist at all it returns the key itself (so a typo is easy to spot
 * on screen instead of showing nothing).
 */
export function t(key) {
  return strings[lang][key] ?? strings.it[key] ?? key;
}

/*
 * applyTranslations(root) — fills in all translatable texts inside "root"
 * (the whole page by default). Also tells the browser which language the page
 * is in (<html lang="...">), which helps screen readers pronounce it.
 * Called by each page when it starts, and after adding new HTML with data-i18n.
 */
export function applyTranslations(root = document) {
  document.documentElement.lang = lang;

  // querySelectorAll finds every element matching the "selector" in brackets.
  // (The @type parts only tell the code editor these are HTML elements.)
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('[data-i18n]'))) {
    el.textContent = t(el.dataset.i18n); // dataset.i18n = the data-i18n value
  }
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('[data-i18n-aria]'))) {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
  for (const el of /** @type {NodeListOf<HTMLInputElement>} */ (root.querySelectorAll('[data-i18n-placeholder]'))) {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  }
}
