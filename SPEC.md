# Cri & Nico — Shared Calendar (Web App Spec)

> Status: v1 spec · Last updated: 2026-11-28
> Setup and usage instructions for humans: see [`GUIDE.md`](GUIDE.md).

## 1. Purpose

A private, shared calendar for **Cri** and **Nico** that replaces the Excel sheet
`asset/Cri-Nico.xlsx` (sheet `Cal-2026`). It keeps the same "one row per day" feel, but
runs on a phone, can be edited by both of us, and is always in sync.

The Excel file is only a reference for how the calendar works. **No data will be imported.**

### How the spreadsheet works today (reference)

| Column | Content | App equivalent |
|---|---|---|
| A | Date (`ddd, d mmm yyyy`); today and weekends highlighted, holidays in yellow | Day row with highlighting |
| B | **Where we sleep that night**: `Cartabbia`, `Boffalora`, `Vacanza`, `-` (one value per day, shared) | Night place |
| B2 | Vacation counter (count of `Vacanza` days) | Vacation counter in the header |
| C | Optional emoji marker for the day (📌 💕 💻 🚁 🛵) | Day marker |
| D | Events as free text separated by ` / `, often `emoji + text + time`, with a `Cri@` / `Nico@` prefix. Trips and guests are repeated over several days (e.g. "Luca", 🪸, 🐈‍⬛) | Structured events with owner, time, emoji, and an optional end date |

## 2. Users & authentication

- Logins are handled by **Supabase Auth** (part of the same free Supabase project that stores the data).
- Exactly **2 accounts**: Nico and Cri, using **email + password**.
- Public sign-up is **disabled**. Both accounts are created by hand in the Supabase dashboard and then added to the `members` table (see `GUIDE.md`).
- Both users can **see and edit everything**. There are no private events.
- The session stays logged in on the phone until logout.

### Forgotten password
- The login screen has a **"Forgot password?"** link. It asks for the email address, and Supabase sends a reset email.
- The link in the email opens the app. The app detects this (Supabase reports a `PASSWORD_RECOVERY` event) and shows a **"Set new password"** form.
- For this to work, the app's web address must be set as **Site URL** and **Redirect URL** in the Supabase dashboard (Authentication → URL Configuration).
- Supabase's built-in email sender is limited: only a few emails per hour, and it may only deliver to addresses that belong to the Supabase project team. If the reset email doesn't arrive, the fallback is to reset the password from the Supabase dashboard (Authentication → Users). Both options are described in `GUIDE.md`.

## 3. Core features (v1)

### 3.1 Day list (main screen)
- A vertical, scrolling list with **one row per day**, like the spreadsheet.
- It **opens on today**, and today's row is highlighted.
- **Weeks start on Monday.**
- **Week number:** each Monday row shows the ISO week number (e.g. `Sett. 12` / `Wk 12`).
- **Weekends** and **holidays** have their own highlight. Holidays are yellow, as in the sheet.
- Each row shows the date (e.g. `lun 5 gen 2026` / `Mon 5 Jan 2026`), the night place (as a coloured badge), the day marker emoji and the day's events.
- A month header (sticky) appears when a new month starts.
- More days load when you scroll up or down (past and future, across years).
- A "Today" button jumps back to the current day.

### 3.2 Night place (per day)
- One **shared** value per day: where we both sleep that night.
- Either user can set, change or **clear** it (back to empty).
- It is chosen from an **editable list of places**, seeded with:

  | Place | Colour | Counts as vacation |
  |---|---|---|
  | Cartabbia | `#8E7CC3` lavender | no |
  | Boffalora | `#C27BA0` pink | no |
  | Vacanza | `#E06666` coral | **yes** |
  | `-` | `#ADB5BD` grey | no |

- Each place has a **name**, a **colour** and a flag **counts as vacation**.
- Places can be added, renamed, recoloured, reordered and deleted in Settings. A place still used by some day cannot be deleted; it must be replaced first.

### 3.3 Vacation counter
- Shown in the header: the number of days **in the current calendar year** whose place counts as vacation.
- It updates immediately when a place changes.

### 3.4 Events
- Fields:
  - **date** (required): the day the event starts
  - **end date** (optional): leave empty for a normal **one-day event** (the default). Set it to make the event span **several days**.
  - **repeats every year** (optional switch, off by default): for birthdays, anniversaries and similar (see *Yearly events* below).
  - **time** (optional, `HH:MM`)
  - **emoji** (optional, a single emoji such as 🚁 🍽️ 💻 🎂, typed with the phone's emoji keyboard)
  - **title** (required, free text, max 200 characters)
  - **owner** (required): `Nico`, `Cri` or `Both`
- **Owner colours:** **Nico → green**, **Cri → light blue**, **Both → orange** (exact values in §6.3).
- A day can have any number of events. Events with a time come first, sorted by time; events without a time follow in creation order.
- Events can be added, edited and deleted. Deleting asks for confirmation inside the app (no browser `confirm()`).

#### Multi-day events
- New events are one day long. In the event form, a **"Lasts several days"** switch shows the **end date** field.
- A multi-day event appears on **every day** from its start date to its end date, with a small `2/5`-style label (day 2 of 5).
- The end date can never be before the start date (checked by the form and by the database).
- Tapping the event on any of its days opens the same event. Editing or deleting it affects the whole range.

#### Yearly events
- In the event form, a **"Repeats every year"** switch makes the event appear on the same day and month **in every year**, from its start year onwards (not in earlier years).
- It is stored **once** in the database. When the app starts it loads **all** yearly events (there are only a few) and places them on the right day of every year shown.
- A yearly event cannot also last several days: the two switches exclude each other (checked by the form and by the database).
- **Editing, deleting and moving** a yearly event always applies to **every year**. There are no one-year exceptions; to change a single year, add a separate normal event for that year.
- **29 February:** in years without that day, the event shows on **28 February**.
- No age or anniversary number is shown (e.g. no "(35)").

#### Moving an event to another day
Two ways, both available:
1. **Change the date in the event form.** For a multi-day event, changing the start date keeps the same length (the end date moves with it), unless the end date is also changed by hand.
2. **Drag and drop** in the day list:
   - **Long-press** an event (about 0.3 seconds) to pick it up. A short tap still opens it, and a normal swipe still scrolls the list.
   - Drag it onto another day. The list scrolls automatically when you drag near the top or bottom edge.
   - Drop it. The event moves to that day. A multi-day event moves as a whole and keeps its length. A yearly event moves to the new day and month in every year.
   - After every move a message appears: *"Moved to Mon 5 Jan — Undo"*, so an accidental drag can be undone with one tap.
   - If saving the move fails, the event goes back to where it was and an error is shown.
   - Dropping on the same day does nothing (the order inside a day always follows the time).
- Drag and drop uses the **SortableJS** library, because the browser's built-in drag and drop does not work with touch on phones (see §6.1).

### 3.5 Day marker
- An optional single emoji per day (like column C: 📌 💕 💻 🚁 🛵), shown next to the date.

### 3.6 Holidays
- Computed in the browser; nothing is stored in the database.
- **Italian national holidays:** 1 Jan Capodanno · 6 Jan Epifania · Pasqua (Easter Sunday, computed) · Lunedì dell'Angelo (Easter Monday, computed) · 25 Apr Liberazione · 1 May Festa del Lavoro · 2 Jun Festa della Repubblica · 15 Aug Ferragosto · 1 Nov Ognissanti · 8 Dec Immacolata · 25 Dec Natale · 26 Dec Santo Stefano
- **Local holiday:** 7 Dec Sant'Ambrogio (patron saint of Milan).
- The holiday name is shown on the day row (in the selected language), and the row is highlighted yellow.
- The list lives in `js/holidays.js`, with a comment showing how to add or remove one.

### 3.7 Search
- A search icon in the header opens a search field.
- Searches **event titles** across all dates (case-insensitive, partial match).
- Results are listed by date. A multi-day event appears once, with its date range. Tapping a result scrolls the day list to that day and highlights it.
- A **yearly event** appears once in the results, on its occurrence **closest in time to today**, past or future (e.g. a birthday 10 days ago shows last week's date, not next year's). If both are equally close, the future one is used.

### 3.8 Backup & restore
The free Supabase plan keeps **no automatic backups**, so the app has its own.
- **Settings → "Download backup"** saves one file to the phone: `calendario-backup-YYYY-MM-DD.json`. It contains all places, days and events, plus the date it was made and a format version number.
- **Settings → "Restore from backup"** lets you choose such a file and **replaces all current data** with its contents:
  1. The app checks the file is a valid backup of this app (and shows an error if not, without changing anything).
  2. It shows what the file contains (number of events, places and days, and the backup date) and asks for confirmation.
  3. It first **downloads a backup of the current data automatically**, so a wrong restore can be undone.
  4. It restores everything in **one database transaction** (`restore_backup` function in `supabase/schema.sql`). If anything fails, nothing is changed.
- **Reminder:** Settings shows the date of the last backup made on this phone. If it is more than **30 days** old (or never), a small banner on the main screen suggests making one.

### 3.9 Installable app (PWA)
- A web app manifest (name, icons, theme colour, `display: standalone`).
- A service worker caches the app shell (HTML, CSS, JS, icons and the CDN libraries), so the app opens quickly and can be added to the home screen on iOS and Android.
- Data is always loaded live from Supabase. Editing offline is **not** in v1.

#### Updates (so phones never get stuck on an old version)
- `sw.js` has one constant, `APP_VERSION` (e.g. `"1.0.0"`). **It must be increased on every release**; a comment at the top of `sw.js` says so.
- The cache name includes `APP_VERSION`. When the new service worker activates, it **deletes the caches of older versions**.
- The page itself (`index.html`) is fetched **network-first**: the newest version is used when there is a connection, and the cached one only when offline.
- When a new version has been downloaded, a message appears: *"New version available — Reload"*. Tapping it reloads the app on the new version.

### 3.10 Loading & offline state ("ghost" screen)
- While data loads, the day list shows **ghost rows**: grey, softly pulsing placeholder shapes in the same layout as real rows (date, place badge, a couple of event bars), plus a ghost header. Bootstrap provides this as the `placeholder` / `placeholder-glow` classes.
- When there is **no connection**, the ghost screen stays, with a banner: *"No connection — retrying…"*.
  - The app retries automatically when the phone reports it is back online (`online` event), and also every 10 seconds.
  - Buttons that change data are disabled while offline.
  - When the connection returns, the banner disappears and the real data replaces the ghost rows.
- The same ghost style is used inside the day sheet and the search results while they load.

### 3.11 Language
- **Italian and English**, with a toggle in Settings.
- It covers all UI text plus day and month names (via `Intl.DateTimeFormat` with `it-IT` / `en-GB`).
- The choice is saved on the device (localStorage). The default is Italian.

### 3.12 Dates and time zones
A common bug in calendar apps is an event jumping to the wrong day because of time zones (e.g. a date saved at 23:30 in Italy becomes "yesterday" in UTC). To avoid it:
- **A day is always a plain date string `YYYY-MM-DD`**, both in the code and in the database (`date` column type, which has no time zone). Event times are a separate `HH:MM` value (`time` column, no time zone).
- "Today" and all dates are computed from the phone's **local** date (year, month, day), never from `toISOString()` or other UTC conversions.
- All date maths (adding days, moving a multi-day event, ISO week numbers, Easter) lives in **one file, `js/dates.js`**, which works only with `YYYY-MM-DD` strings. Other files never do date calculations themselves.

### 3.13 Saving, errors and simultaneous edits
- **Simultaneous edits:** if Cri and Nico change the same thing at the same moment, **the last save wins**. This is acceptable for two people. The other person sees the change the next time the app refreshes (when it is opened or comes back into focus).
- If you try to edit or move an event that the other person has **deleted** in the meantime, the app shows *"This event no longer exists"* and refreshes the day.
- **When saving fails** (no signal, server error):
  - an error message is shown (Bootstrap `alert` or `toast`) in plain language,
  - the form **stays open with everything you typed**, so nothing is lost and you can tap Save again,
  - the Save button is disabled while a save is in progress, to avoid saving the same thing twice.

## 4. Screens & user flow

```
Login ──(Forgot password?)──> Reset email ──> Set new password
  └─> Day list  (header: year · 🏖 vacation counter · 🔍 search · ⚙️ settings)
        ├─ tap a day ──> Day sheet (panel sliding up from the bottom)
        │                 ├─ Night place picker (incl. "none")
        │                 ├─ Day marker emoji
        │                 ├─ Events list (tap to edit)
        │                 └─ + Add event ──> Event form
        │                                     (date, "lasts several days" + end date,
        │                                      time, emoji, title, owner)
        ├─ long-press + drag an event ──> drop on another day ──> "Moved — Undo"
        ├─ 🔍 Search ──> results ──> jump to day
        └─ ⚙️ Settings
              ├─ Places (add / edit / reorder / delete)
              ├─ Language (IT / EN)
              ├─ Backup: download / restore (+ last backup date)
              └─ Logout
```

- **Mobile-first only.** The app is designed for phone screens (~360–430 px wide). On desktop it simply shows the same centred phone-width layout.
- Large tap targets.
- The day sheet closes with its **close button (✕)** or by **tapping outside it** (Bootstrap's standard behaviour). No swipe-to-close.
- Accessible: semantic HTML, labelled form controls, sufficient colour contrast. The owner is shown with a text label/initial as well as colour. Drag and drop is never the only way to do something (the date field in the form does the same).

## 5. Data model (Supabase / Postgres)

```sql
members (
  user_id     uuid primary key references auth.users,
  name        text not null            -- 'Nico' | 'Cri'
)

places (
  id          bigint generated by default as identity primary key,
  name        text not null unique,
  color       text not null,           -- hex, e.g. '#8E7CC3'
  is_vacation boolean not null default false,
  sort        int not null default 0
)

days (
  date         date primary key,
  place_id     bigint references places(id) on delete restrict,
  marker_emoji text,
  updated_by   uuid references auth.users,
  updated_at   timestamptz not null default now()
)

events (
  id          bigint generated by default as identity primary key,
  date        date not null,           -- start day
  end_date    date,                    -- null = one-day event
  yearly      boolean not null default false,  -- true = repeats every year on the same day and month
  time        time,
  emoji       text,
  title       text not null check (length(title) between 1 and 200),
  owner       text not null check (owner in ('nico','cri','both')),
  created_by  uuid references auth.users,
  updated_at  timestamptz not null default now(),
  check (end_date is null or end_date >= date),
  check (not (yearly and end_date is not null))   -- a yearly event is always one day long
)
create index on events (date);
create index on events (end_date);
```

- A `days` row exists only when a place or marker is set (sparse). Days with no row show as empty. Clearing both place and marker deletes the row.
- Loading a range of days fetches every event that **overlaps** it:
  `not yearly and date <= range_end and coalesce(end_date, date) >= range_start`.
- **Yearly events** are loaded separately, all at once, when the app starts (`where yearly`), and placed on each year's matching day in the browser (§3.4).
- **Row Level Security** is enabled on every table. Select/insert/update/delete are allowed only when
  `exists (select 1 from members where user_id = auth.uid())`. A helper function `is_member()` holds this check so every policy uses the same rule.
- **`restore_backup(payload jsonb)`**: a database function used by Restore (§3.8). It first checks `is_member()`, then, in one transaction, deletes all events, days and places, inserts the ones from the backup (keeping their ids), and resets the id counters so new rows don't clash. If any step fails, the whole restore is cancelled.
- Ids use `generated by default` (not `always`) so a restore can put back the original ids.
- `supabase/schema.sql` contains the tables, `is_member()`, the RLS policies, `restore_backup()` and the seed places.

## 6. Tech stack & hosting (all free)

| Concern | Choice |
|---|---|
| Frontend | Plain **HTML + CSS + JavaScript** (ES modules), no JS framework, no build step |
| UI framework | **Bootstrap 5.3** (CSS + JS bundle) |
| Backend / DB / Auth | **Supabase** free tier (Postgres + Auth + RLS) |
| Hosting | **GitHub Pages** (alternative: Cloudflare Pages), free |
| Sync | Data is re-fetched when the app opens or regains focus; no realtime in v1 |

### 6.1 External libraries
Nothing has to be installed: every library is loaded by the browser from the **jsDelivr CDN**, at an **exact, pinned version** written in `index.html` (so an update somewhere else can never break the app). The service worker caches them for fast start-up.

| Library | What it's for |
|---|---|
| Bootstrap 5.3 (CSS + `bootstrap.bundle.min.js`) | Layout, styling, bottom panel, pop-ups, messages, ghost placeholders |
| Bootstrap Icons | Icons (search, settings, add, today, drag) |
| `@supabase/supabase-js` v2 | Talking to Supabase: login, reading and saving data |
| SortableJS | Drag and drop of events between days, with touch support on phones |

The exact versions are chosen when the code is written and listed in `GUIDE.md`.

### 6.2 UI with Bootstrap

Bootstrap ships its own JavaScript bundle (`bootstrap.bundle.min.js`, which already includes Popper). It handles opening and closing the bottom panel, the pop-ups and the collapsible navbar, so `js/app.js` only has to call Bootstrap's API (e.g. `bootstrap.Offcanvas.getOrCreateInstance(el).show()`) and does not reimplement that behaviour.

| UI piece | Bootstrap component |
|---|---|
| Header (year, vacation counter, search, settings) | `navbar` with `sticky-top` |
| Day rows | `list-group` / `list-group-item` with `badge` for the night place and events |
| Owner colours | `badge` with custom colour classes: `.owner-nico`, `.owner-cri`, `.owner-both` |
| Day sheet | `offcanvas offcanvas-bottom` (a panel that slides up from the bottom) |
| Event form, confirmations | `modal` (`modal-fullscreen-sm-down` on phones) |
| Forms (login, event, places) | `form-control`, `form-select`, `form-check form-switch`, `form-label`, `btn`, `input-group` |
| Search results | `list-group` inside an `offcanvas` or a `modal` |
| Messages / errors / "Undo" / "New version" | `alert` and `toast` |
| Ghost loading screen | `placeholder` + `placeholder-glow` |

- Dark mode: Bootstrap 5.3 supports `data-bs-theme="light|dark"`. A few lines in `js/app.js` set it to match the phone's setting (`prefers-color-scheme`), and the custom colours must stay readable in both modes.

### 6.3 Colours: one place to change them all
**All app colours are defined once**, as CSS variables in a single block at the **top of `css/app.css`** (`:root { ... }`). Every other CSS rule and every badge uses these variables (`var(--color-nico)` etc.). The JavaScript never contains colour values. To change a colour everywhere in the app, you change **one line**.

| Variable | Used for | Starting value (from the Excel sheet) |
|---|---|---|
| `--color-nico` | Nico's events | `#2EC07A` green |
| `--color-cri` | Cri's events | `#7FD3F7` light blue |
| `--color-both` | Shared events | `#FF9900` orange |
| `--color-holiday` | Holiday rows | `#FFE599` yellow |
| `--color-weekend` | Weekend rows | `#EEF1F4` light grey |
| `--color-today` | Today's row outline | `#0D6EFD` blue |
| `--color-text-on-badge` | Text on coloured badges | `#1F1F1F` near-black |

- Right below, a second block (`[data-bs-theme="dark"] { ... }`) holds the dark-mode versions of the same variables, also one line each.
- **Place colours** are different: they are data, chosen per place in **Settings → Places**. Their starting values are in the seed data of `supabase/schema.sql` (§3.2).

### 6.4 Security notes
- The Supabase **anon key** is public by design and lives in `js/config.js`. Security comes from RLS, the `members` allowlist and disabled sign-ups.
- Note: the Supabase free tier **pauses a project after ~1 week without activity**. Daily use keeps it active; `GUIDE.md` explains how to wake it up.

### 6.5 File layout

```
index.html
manifest.webmanifest
sw.js                  service worker: offline app shell, APP_VERSION, updates
icons/                 app icons (192, 512, maskable)
css/app.css            colour variables (top) + overrides on top of Bootstrap
js/app.js              UI: day list, day sheet, forms, drag & drop, search, settings, ghost/offline state
js/db.js               all Supabase calls (auth, password reset, places, days, events, backup/restore)
js/dates.js            all date maths on YYYY-MM-DD strings (today, add days, ISO week, ranges)
js/holidays.js         Italian holidays + Sant'Ambrogio + Easter computation
js/i18n.js             IT / EN strings and date formatting
js/config.js           Supabase URL + anon key
supabase/schema.sql    tables, is_member(), RLS policies, restore_backup(), seed data
GUIDE.md               setup, deployment and usage guide (kept up to date with the code)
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
- **SQL (`supabase/schema.sql`):** explain every table, column, constraint, function and RLS policy, and say exactly where to paste or run the file in the Supabase dashboard.
- **Configuration:** `js/config.js` explains where to find the Supabase URL and anon key in the dashboard, and why the anon key is safe to make public.
- **"How to change" hints:** where a change is likely (colours, the default language, the holiday list, the seed places, `APP_VERSION`), add a comment like "To change Nico's colour, edit this value".
- Comments must stay accurate: when code changes, its comments (and `GUIDE.md`) are updated in the same change.

Clear and simple code comes first: comments explain the code, they don't make up for confusing code.

## 7. Non-goals (v1)

- Importing the Excel data
- Offline editing / offline sync (offline shows the ghost screen only)
- Notifications or reminders
- Repeat patterns other than yearly (weekly, monthly…), one-year exceptions to a yearly event, and showing ages / anniversary numbers
- Showing who last changed a day's place (`updated_by` is saved in the database but not shown)
- More than 2 users, roles or private events
- A desktop-specific layout
- Google / Apple Calendar sync
- Realtime live updates while both have the app open
- Automatic scheduled backups (backups are manual, with a reminder)

## 8. Privacy

- `asset/Cri-Nico.xlsx` contains personal data and **must never be committed**. `asset/.gitignore` ignores `*.xlsx`.
- If the repo is public (needed for free GitHub Pages), nothing personal may be in it. All calendar data lives only in Supabase, and backup files stay on your phone.

## 9. Acceptance checklist (v1 is done when…)

- [ ] Nico and Cri can each log in on their phones; any other account is blocked by RLS.
- [ ] "Forgot password?" sends a reset email and the link lets you set a new password.
- [ ] The day list opens on today, with today, weekends, holidays (incl. Sant'Ambrogio) highlighted, weeks starting Monday and week numbers shown.
- [ ] Either user can set or clear a day's night place; the other sees it after reopening the app.
- [ ] The vacation counter matches the number of vacation days in the year.
- [ ] Events can be created, edited and deleted with time, emoji, title and owner, and are coloured green / light blue / orange.
- [ ] A multi-day event shows on every day of its range with a `n/total` label.
- [ ] A yearly event shows on the same day in every year from its start year (on 28 Feb when 29 Feb doesn't exist); editing, moving or deleting it affects every year; search shows its occurrence closest to today.
- [ ] An event can be moved by changing its date and by long-press drag and drop; "Undo" puts it back.
- [ ] An event saved late in the evening stays on the correct day.
- [ ] Places can be managed in Settings.
- [ ] Search finds events and jumps to their day.
- [ ] A backup can be downloaded and restored; an invalid file changes nothing.
- [ ] With no connection, the ghost screen and the "No connection" banner show, and data appears when the connection returns.
- [ ] A failed save shows an error and keeps the typed data.
- [ ] The app can be installed to the home screen; after `APP_VERSION` is increased, phones get the new version.
- [ ] Changing one colour variable at the top of `css/app.css` changes that colour everywhere.
- [ ] The IT / EN toggle switches all text and dates.

## 10. Decisions on former open questions

- **Recurring yearly events:** included in v1 as *Yearly events* (§3.4). No ages / anniversary numbers.
- **Vacation counter period:** the calendar year, 1 January – 31 December (§3.3).
- **Who last changed the night place:** not shown (§7).

No open questions remain.
