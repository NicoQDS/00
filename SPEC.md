# 00 — Personal Web App (Spec)

> Status: v1 spec · Last updated: 2026-11-28
> Setup and usage instructions for humans: see [`GUIDE.md`](GUIDE.md).
> Each functionality ("app") inside 00 has its own spec in `docs/`.

## 1. Purpose

**00** ("main") is Nico's personal web app: one place, installed once on the phone, that
collects several **functionalities** ("apps"). Each app is a page of 00.

| App | Id | Folder | Spec | Used by |
|---|---|---|---|---|
| **Calendario** — shared calendar for Cri & Nico (**landing page**) | `calendar` | `apps/calendar/` | [`docs/calendar.md`](docs/calendar.md) | Nico, Cri |
| **Spesa** — shared shopping list | `lists` | `apps/lists/` | [`docs/lists.md`](docs/lists.md) | Nico, Cri |
| **Peso** — weight tracker | `weight` | `apps/weight/` | [`docs/weight.md`](docs/weight.md) | Nico, Cri |
| **Patrimonio** — net worth tracker | `networth` | `apps/networth/` | [`docs/networth.md`](docs/networth.md) | Nico, Cri |
| **CHF-EUR** — franc / euro exchange rate | `chfeur` | `apps/chfeur/` | [`docs/chfeur.md`](docs/chfeur.md) | Nico, Cri |
| *(future apps are added here)* | | | | |

Everything the apps have in common (login, access rules, the menu, phone install and
updates, offline screen, language, dates, colours, messages) is built **once** in `core/`
and described in this file. An app's spec only describes what is specific to it.

## 2. Users, login and access

### 2.1 Accounts
- Logins are handled by **Supabase Auth** (part of the same free Supabase project that stores the data).
- Exactly **2 accounts**: Nico and Cri, using **email + password**.
- Public sign-up is **disabled**. Both accounts are created by hand in the Supabase dashboard and then added to the `members` table (see `GUIDE.md`).
- **One login for all of 00:** after logging in once, every app page is available without logging in again. The session stays logged in on the phone until logout.

### 2.2 Who can use which app
- Every app has an **id** (e.g. `calendar`). The `app_access` table lists which person can use which app (one row per person per app).
- Some apps are shared (the calendar: Nico and Cri), others may be for **one person only**.
- The **database** enforces it: every table of an app is protected by an RLS policy that checks `has_app('<app id>')` (§5). Someone without access gets no data, even by calling Supabase directly.
- The **app** follows it: the ☰ menu shows only the apps you can use, and opening an app page without access sends you to the landing page.
- Access is changed in the Supabase dashboard with one SQL line (see `GUIDE.md`). There is no access screen inside 00.

### 2.3 Forgotten password
- The login screen has a **"Forgot password?"** link. It asks for the email address, and Supabase sends a reset email.
- The link in the email opens 00. The app detects this (Supabase reports a `PASSWORD_RECOVERY` event) and shows a **"Set new password"** form.
- For this to work, 00's web address must be set as **Site URL** and **Redirect URL** in the Supabase dashboard (Authentication → URL Configuration).
- Supabase's built-in email sender is limited: only a few emails per hour, and it may only deliver to addresses that belong to the Supabase project team. If the reset email doesn't arrive, the fallback is to reset the password from the Supabase dashboard (Authentication → Users). Both options are described in `GUIDE.md`.

## 3. Shared features

### 3.1 Front door and landing page
- `index.html` at the root of 00 is the **front door**: it shows the login (and the password reset), and as soon as you are logged in it opens the **landing app**.
- The landing app is the **first app in the app list** (`core/js/apps.js`, §3.2) that you have access to. The list starts with the **calendar**, so 00 opens on the calendar. To change the landing app, move another app to the top of the list.
- The installed phone app opens on the front door too, so it goes straight to the calendar.
- Every app page checks on load: not logged in → back to the front door; no access to this app → to the landing app.

### 3.2 The ☰ menu (moving between apps)
- Every app page has the same **☰ button**, first in its bottom bar (§3.8). It opens a panel from the left (Bootstrap `offcanvas-start`) with:
  - the apps you can use (the current one marked ✓), in two parts, each with a line and a title: **Utilities / Strumenti** (Calendar, Shopping, Weight) and **Finance / Finanze** (Net worth, CHF-EUR); a part with no apps you can use isn't shown. Tapping one opens it. CHF-EUR has a coloured circle when its signal is yellow or green (`docs/chfeur.md` §3.5),
  - at the very bottom, **Settings / Impostazioni**: **Language** (IT / EN), **UI** (the colours: blue / green), **Test notifications / Prova notifiche** (shows one example of each notification, §3.9; their buttons only close them) and **Log out**.
- The menu is built once, in `core/js/ui.js`, from the app list in **`core/js/apps.js`**. Each entry has: id, name (IT and EN), Bootstrap icon, page path, group (the part of the menu it is in). Adding an app = adding one entry (plus the steps in §9).
- Menu names are shown in capitals.
- App-specific settings stay inside each app (e.g. the calendar's ⚙️ Settings for places and backup).

### 3.3 Installable app (PWA)
- **One** web app manifest for all of 00 (name **00**, icons, theme colour, `display: standalone`, start and scope = the root of 00). There is one icon on the phone, not one per app.
- **One** service worker (`sw.js` at the root) caches the shell of every app (HTML, CSS, JS, icons and the CDN libraries), so 00 opens quickly and can be added to the home screen on iOS and Android.
- Data is always loaded live from Supabase. Editing offline is **not** in v1.

#### Updates (so phones never get stuck on an old version)
- `sw.js` has one constant, `APP_VERSION` (e.g. `"1.0.0"`), for the whole of 00. **It must be increased on every release** of any app; a comment at the top of `sw.js` says so.
- The cache name includes `APP_VERSION`. When the new service worker activates, it **deletes the caches of older versions**.
- All files (own and libraries) are served **cache-first**: the app opens from the cached copy without waiting for the network. Updates arrive as a whole new version: the browser checks `sw.js` in the background on every open; when `APP_VERSION` changed, the new version downloads all its files and the page offers "Reload".
- When a new version has been downloaded, a message appears: *"New version"*, with a round arrow as its button. Tapping the arrow reloads the page on the new version. It's a notification (§3.9).

### 3.4 Loading & offline state (loading circle)
- While data loads, **every page** shows the same **turning circle** in the middle of the screen (Bootstrap `spinner-border` in `.loading-late`, `core/css/base.css`), only if loading takes longer than half a second. The top and bottom bars stay hidden until the data is ready, so the whole page appears at once.
- When there is **no connection**, the circle stays, with a banner: *"No connection"*.
  - The app retries automatically when the phone reports it is back online (`online` event), and also every 10 seconds.
  - Buttons that change data are disabled while offline.
  - When the connection returns, the banner disappears and the real data replaces the circle.
- The banner and the retry logic are shared (`core/js/ui.js`).

### 3.5 Language
- **Italian and English**, chosen in the ☰ menu, the same for all apps.
- It covers all UI text plus day and month names (via `Intl.DateTimeFormat` with `it-IT` / `en-GB`).
- The choice is saved on the device (localStorage). The default is Italian.
- Shared texts (login, menu, errors, offline banner) live in `core/js/i18n.js`; each app adds its own texts (e.g. `apps/calendar/js/strings.js`).

### 3.6 Dates and time zones
A common bug is a date jumping to the wrong day because of time zones (e.g. a date saved at 23:30 in Italy becomes "yesterday" in UTC). To avoid it, in every app:
- **A day is always a plain date string `YYYY-MM-DD`**, both in the code and in the database (`date` column type, which has no time zone). Times of day are a separate `HH:MM` value (`time` column, no time zone).
- "Today" and all dates are computed from the phone's **local** date (year, month, day), never from `toISOString()` or other UTC conversions.
- All date maths lives in **one shared file, `core/js/dates.js`**, which works only with `YYYY-MM-DD` strings. Other files never do date calculations themselves.

### 3.7 Saving, errors and simultaneous edits
- **Simultaneous edits:** if Cri and Nico change the same thing at the same moment, **the last save wins**. This is acceptable for two people. The other person sees the change the next time the page refreshes (when it is opened or comes back into focus).
- **When saving fails** (no signal, server error):
  - an error message is shown (a red notification, §3.9; Bootstrap `alert` on the login page) in plain language,
  - the form **stays open with everything you typed**, so nothing is lost and you can tap Save again,
  - the Save button is disabled while a save is in progress, to avoid saving the same thing twice.
- Deleting something always asks for confirmation inside the app (never the browser's `confirm()`).

### 3.8 Top bar and bottom bar
- Every app page has the **same two bars**; the look is the calendar's:
  - **top bar:** the app's name as title (big, bold) on the left, the app's own icons on the right (no frame; the last one is **⋮** when there is a menu);
  - **bottom bar:** four equal places, icons only. **☰** is always the first; a **filter**, if the app has one, is always the last.
- The styles are written once, in `core/css/base.css` part 3 (`.app-page`, `.app-header`, `.app-bottom-bar`). An app chooses only which buttons it has; it never restyles the bars.
- On iPhone / iPad the bottom bar and the ☰ menu keep 16px more free space at the bottom (`--space-bottom`, `core/css/base.css`).

### 3.9 Notifications
- Every message of 00 is the same **low white pill** at the top of the screen, over the top bar: an icon, a short text on one line, an icon button (not always), ✕. Several at once go one under the other.
- **With a button** it stays until closed (*"New version"*, CHF-EUR's green signal, the calendar's *"Backup due"*), except *"Moved to …"*, whose button is undo. **Without a button** it hides itself after 6 seconds.
- **Errors** are the same pill in **red**, with a warning sign; a long text goes on more lines.
- One function makes them all: `showNotice()` in `core/js/ui.js` (`showToast()` is its short form, for errors). The look is `.notice` in `core/css/base.css`.
- Not notifications: the *"No connection"* banner (§3.4), which shows a state and goes away by itself, and the messages inside the login page.

## 4. Screens & flow (shared part)

```
00 front door (index.html)
  ├─ Login ──(Forgot password?)──> Reset email ──> Set new password
  └─ logged in ──> landing app (Calendario)
                    └─ ☰ menu ──> other apps you can use · Language · Logout
```

- **Mobile-first only.** 00 is designed for phone screens (~360–430 px wide). On desktop it simply shows the same centred phone-width layout.
- Large tap targets. Accessible: semantic HTML, labelled form controls, sufficient colour contrast; colour is never the only way information is shown.
- Each app's own screens are in its spec (calendar: `docs/calendar.md` §4).

## 5. Shared data model (Supabase / Postgres)

There is **one Supabase project** for all of 00 (the free plan allows only 2 projects).
Every app's tables start with a **prefix** of its own (calendar: `cal_`, Liste: `list_`), so apps never clash.

```sql
members (
  user_id     uuid primary key references auth.users,
  name        text not null            -- 'Nico' | 'Cri'
)

app_access (
  user_id     uuid references members(user_id) on delete cascade,
  app         text not null,           -- app id, e.g. 'calendar'
  primary key (user_id, app)
)
```

- **`is_member()`**: true when the logged-in user (`auth.uid()`) is in `members`.
- **`has_app(app_id text)`**: true when the logged-in user has a row in `app_access` for that app. **Every RLS policy of every app table uses it**, so the rule lives in one place.
- RLS on `members` and `app_access`: each user can **read only their own rows** (that's how the ☰ menu knows which apps to show). Nobody can change them from the app; they are edited only in the Supabase dashboard.
- `supabase/00-core.sql` creates these two tables, the two helper functions and their RLS policies. It is run **first**, then each app's own SQL file (e.g. `supabase/calendar.sql`).

## 6. Tech stack & hosting (all free)

| Concern | Choice |
|---|---|
| Frontend | Plain **HTML + CSS + JavaScript** (ES modules), no JS framework, no build step |
| UI framework | **Bootstrap 5.3** (CSS + JS bundle) |
| Backend / DB / Auth | **Supabase** free tier (Postgres + Auth + RLS), one project for all of 00 |
| Hosting | **GitHub Pages** at `https://nicoqds.github.io/00/`, free |
| Pages | **One HTML page per app** (`apps/<id>/index.html`), all sharing `core/` |
| Sync | Data is re-fetched when a page opens or regains focus; no realtime in v1 |

### 6.1 External libraries
Nothing has to be installed: every library is loaded by the browser from the **jsDelivr CDN**, at an **exact, pinned version** (so an update somewhere else can never break 00). The service worker caches them for fast start-up. Every page loads the shared ones; an app may add its own (listed in its spec).

| Library | What it's for | Used by |
|---|---|---|
| Bootstrap 5.3 (CSS + `bootstrap.bundle.min.js`) | Layout, styling, panels, pop-ups, messages, loading circle | all pages |
| Bootstrap Icons | Icons | all pages |
| Montserrat (`@fontsource-variable/montserrat`) | The font of all text (set once in `core/css/base.css`) | all pages |
| `@supabase/supabase-js` v2 | Talking to Supabase: login, reading and saving data | all pages |
| SortableJS | Touch drag and drop | calendar |

The exact versions are chosen when the code is written and listed in `GUIDE.md`.

### 6.2 Bootstrap
- Bootstrap ships its own JavaScript bundle (`bootstrap.bundle.min.js`, which already includes Popper). It handles opening and closing panels and pop-ups, so the code only calls Bootstrap's API (e.g. `bootstrap.Offcanvas.getOrCreateInstance(el).show()`) and does not reimplement that behaviour.
- Shared pieces: ☰ menu = `offcanvas offcanvas-start`; login form = `form-control` + `btn`; notifications = `toast` (§3.9); login messages = `alert`; loading = `spinner-border`.
- **Light colours only:** 00 has no dark mode. It always uses Bootstrap's light colours, even when the phone is set to dark mode.

### 6.3 Colours: one place to change them all
- **All colours of 00 are defined once**, as CSS variables in a single block at the **top of `core/css/base.css`** (`:root { ... }`), grouped by app (a "Shared" group, a "Calendar" group, ...). Every CSS rule in every app uses these variables (`var(--color-2-nico)` etc.). The JavaScript never contains colour values. To change a colour everywhere, you change **one line**.
- Shared variables: `--color-text-on-badge` (`#1F1F1F`, text on coloured badges). Each app's variables are listed in its spec (calendar: `docs/calendar.md` §6.3).
- Colours that are user data (e.g. the calendar's place colours, Liste's group colours) are stored in the database, not in CSS.

### 6.4 Security notes
- The Supabase **anon key** is public by design and lives in `core/js/config.js`. Security comes from RLS, the `members` + `app_access` tables and disabled sign-ups.
- Hiding an app from the ☰ menu is only for convenience; the real protection is the RLS policy with `has_app()`.
- Note: the Supabase free tier **pauses a project after ~1 week without activity**. Daily use keeps it active; `GUIDE.md` explains how to wake it up.

### 6.5 File layout

```
index.html               front door: login, password reset, then opens the landing app
manifest.webmanifest     the one installable app "00"
sw.js                    service worker: caches all apps, APP_VERSION, updates
icons/                   app icons (192, 512, maskable; the iPhone one is a full square, no transparency)

core/                    shared by all apps
  css/base.css           ALL colour variables (top) + shared styles on top of Bootstrap
  js/config.js           Supabase URL + anon key
  js/supabase.js         the Supabase connection, login / logout / password reset, access check
  js/apps.js             the list of apps (id, names, icon, path, group); the first one is the landing app
  js/ui.js               ☰ menu, notifications, offline banner + retry
  js/test-notices.js     the menu's "Test notifications"
  js/i18n.js             current language, shared IT / EN texts, date formatting
  js/dates.js            all date maths on YYYY-MM-DD strings

apps/
  calendar/              Calendario (files listed in docs/calendar.md §6.4)
  lists/                 Liste (files listed in docs/lists.md §6)
  weight/                Peso (files listed in docs/weight.md §6)
  networth/              Patrimonio (files listed in docs/networth.md §6)
  chfeur/                CHF-EUR (files listed in docs/chfeur.md §5)

supabase/
  00-core.sql            members, app_access, is_member(), has_app(), their RLS
  calendar.sql           the calendar's tables (see docs/calendar.md §5)
  lists.sql              Liste's tables + starting groups and items (see docs/lists.md §5)
  chfeur.sql             CHF-EUR's tables + starting providers (see docs/chfeur.md §4)
  weight.sql             Peso's tables, empty (see docs/weight.md §5)
  networth.sql           Patrimonio's tables, empty (see docs/networth.md §5)

docs/
  calendar.md            spec of the calendar
  lists.md               spec of Liste
  weight.md              spec of Peso
  networth.md            spec of Patrimonio
  chfeur.md              spec of CHF-EUR
SPEC.md                  this file
GUIDE.md                 setup, deployment and usage guide (kept up to date with the code)
```

### 6.6 Code comments (required)

The owner has limited coding experience, so the code must be **commented heavily** and should read like a guided tour. These rules apply to every file (HTML, CSS, JS, SQL).

- **File header:** every file starts with a comment block that explains what the file is for, how it fits with the other files, and which files it uses or is used by.
- **Every function:** a comment above it explains, in plain language, what it does, why it exists, what each input means, what it returns, and when it gets called (e.g. "runs when you tap a day").
- **Step-by-step comments** inside longer functions, one short comment per logical step ("1. Load the events for this day", "2. Sort them by time", ...).
- **Explain the non-obvious:** whenever the code uses a concept a beginner may not know (`async`/`await`, promises, `fetch`, the DOM, event listeners, localStorage, service workers, CSS variables, Bootstrap classes and components, SortableJS, SQL `JOIN`, transactions, RLS policies), add a short explanation of what it is and why it's used here.
- **Plain language:** short sentences, no unexplained jargon or abbreviations. Comments are in **English**.
- **HTML:** comment each main section of the page (header, day list, modals) and say which JS code fills or controls it.
- **CSS:** comment each group of rules with what it changes on screen (e.g. "makes today's row stand out").
- **SQL (`supabase/*.sql`):** explain every table, column, constraint, function and RLS policy, and say exactly where to paste or run the file in the Supabase dashboard.
- **Configuration:** `core/js/config.js` explains where to find the Supabase URL and anon key in the dashboard, and why the anon key is safe to make public.
- **"How to change" hints:** where a change is likely (colours, the default language, the holiday list, the seed places, `APP_VERSION`), add a comment like "To change Nico's colour, edit this value".
- Comments must stay accurate: when code changes, its comments (and `GUIDE.md`) are updated in the same change.

Clear and simple code comes first: comments explain the code, they don't make up for confusing code.

## 7. Non-goals (v1)

- Offline editing / offline sync (offline shows the loading circle only)
- Notifications or reminders
- More than 2 users, or an access-management screen inside 00 (access is set in the Supabase dashboard)
- A desktop-specific layout
- One separate installable app per functionality (there is one: 00)
- Each app's own non-goals are in its spec

## 8. Privacy

- `asset/Cri-Nico.xlsx` contains personal data and **must never be committed**. `asset/.gitignore` ignores `*.xlsx`.
- The repo is public (needed for free GitHub Pages), so nothing personal may be in it. All data lives only in Supabase, and backup files stay on your phone.

## 9. How to add a new app

1. Choose an **id** (short, English, lowercase, e.g. `notes`) and a **table prefix** (e.g. `notes_`).
2. Write its spec in `docs/<id>.md` and add a row to the table in §1.
3. Create `apps/<id>/index.html` (+ its CSS and JS). It loads the shared `core/` files, uses the shared top and bottom bars (§3.8) and calls the shared login/access check and ☰ menu.
4. Create `supabase/<id>.sql` with its tables (with the prefix) and RLS policies using `has_app('<id>')`. Run it in the Supabase SQL Editor.
5. Give access: insert one `app_access` row per person who may use it (see `GUIDE.md`).
6. Add one entry to `core/js/apps.js` so it appears in the ☰ menu.
7. Add its colour variables (if any) to its own group at the top of `core/css/base.css`, and its texts to its strings file.
8. Add its files to the cache list in `sw.js`, increase `APP_VERSION`, add a "Using …" part to `GUIDE.md`, commit and push.

## 10. Acceptance checklist (00 shell, v1)

- [ ] Nico and Cri can each log in on their phones; any account not in `members` is blocked by RLS.
- [ ] "Forgot password?" sends a reset email and the link lets you set a new password.
- [ ] After login, 00 opens on the calendar.
- [ ] The ☰ menu shows only the apps the logged-in person can use, and switches between them without logging in again.
- [ ] Opening an app page without access sends you to the landing app, and its data is blocked by RLS.
- [ ] The IT / EN choice in the ☰ menu switches all text and dates in every app.
- [ ] With no connection, the loading circle and the "No connection" banner show, and data appears when the connection returns.
- [ ] A failed save shows an error and keeps the typed data.
- [ ] 00 can be installed to the home screen as one app; after `APP_VERSION` is increased, phones get the new version.
- [ ] Changing one colour variable at the top of `core/css/base.css` changes that colour everywhere.
- [ ] Each app's own checklist (calendar: `docs/calendar.md` §8, Liste: `docs/lists.md` §7) passes.
