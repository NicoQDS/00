# Cri & Nico — Shared Calendar (Web App Spec)

> Status: v1 spec · Last updated: 2026-11-28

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
| D | Events as free text separated by ` / `, often `emoji + text + time`, with a `Cri@` / `Nico@` prefix | Structured events with owner, time, emoji |

## 2. Users & authentication

- Exactly **2 accounts**: Nico and Cri.
- Login with **email + password** (Supabase Auth).
- Public sign-up is **disabled**. Both accounts are created by hand in the Supabase dashboard.
- Both users can **see and edit everything**. There are no private events.
- The session stays logged in on the phone until logout.

## 3. Core features (v1)

### 3.1 Day list (main screen)
- A vertical, scrolling list with **one row per day**, like the spreadsheet.
- It **opens on today**, and today's row is highlighted.
- **Weekends** and **Italian public holidays** have their own highlight. Holidays are yellow, as in the sheet.
- Each row shows the date (e.g. `lun 5 gen 2026` / `Mon 5 Jan 2026`), the night place (as a coloured chip), the day marker emoji and the day's events.
- A month header (sticky) appears when a new month starts.
- More days load when you scroll up or down (past and future, across years).
- A "Today" button jumps back to the current day.

### 3.2 Night place (per day)
- One **shared** value per day: where we both sleep that night.
- Either user can set or change it.
- It is chosen from an **editable list of places**, seeded with:

  | Place | Counts as vacation |
  |---|---|
  | Cartabbia | no |
  | Boffalora | no |
  | Vacanza | **yes** |
  | `-` | no |

- Each place has a **name**, a **colour** and a flag **counts as vacation**.
- Places can be added, renamed, recoloured, reordered and deleted in Settings. A place still used by some day cannot be deleted; it must be replaced first.

### 3.3 Vacation counter
- Shown in the header: the number of days **in the selected/current calendar year** whose place counts as vacation.
- It updates immediately when a place changes.

### 3.4 Events
- Fields:
  - **date** (required)
  - **time** (optional, `HH:MM`)
  - **emoji** (optional, a single emoji such as 🚁 🍽️ 💻 🎂)
  - **title** (required, free text)
  - **owner** (required): `Nico`, `Cri` or `Both`
- **Owner colours:**
  - **Nico → green**
  - **Cri → light blue**
  - **Both → orange**
- A day can have any number of events. Events with a time come first, sorted by time; events without a time follow in creation order.
- Events can be added, edited and deleted. Deleting asks for confirmation inside the app (no browser `confirm()`).

### 3.5 Day marker
- An optional single emoji per day (like column C: 📌 💕 💻 🚁 🛵), shown next to the date.

### 3.6 Italian public holidays
- Computed in the browser; nothing is stored in the database:
  - 1 Jan Capodanno · 6 Jan Epifania · Pasqua · Lunedì dell'Angelo (Easter Monday, computed) · 25 Apr Liberazione · 1 May Festa del Lavoro · 2 Jun Festa della Repubblica · 15 Aug Ferragosto · 1 Nov Ognissanti · 8 Dec Immacolata · 25 Dec Natale · 26 Dec Santo Stefano
- The holiday name is shown on the day row (in the selected language), and the row is highlighted yellow.

### 3.7 Search
- A search icon in the header opens a search field.
- Searches **event titles** across all dates (case-insensitive, partial match).
- Results are listed by date. Tapping a result scrolls the day list to that day and highlights it.

### 3.8 Installable app (PWA)
- A web app manifest (name, icons, theme colour, `display: standalone`).
- A service worker caches the app shell (HTML, CSS, JS, icons), so the app opens quickly and can be added to the home screen on iOS and Android.
- Data is always loaded live from Supabase. Editing offline is **not** in v1.

### 3.9 Language
- **Italian and English**, with a toggle in Settings.
- It covers all UI text plus day and month names (via `Intl.DateTimeFormat` with `it-IT` / `en-GB`).
- The choice is saved on the device (localStorage). The default is Italian.

## 4. Screens & user flow

```
Login
  └─> Day list  (header: year · 🏖 vacation counter · 🔍 search · ⚙️ settings)
        ├─ tap a day ──> Day sheet (bottom sheet)
        │                 ├─ Night place picker
        │                 ├─ Day marker emoji
        │                 ├─ Events list (tap to edit)
        │                 └─ + Add event ──> Event form (time, emoji, title, owner)
        ├─ 🔍 Search ──> results ──> jump to day
        └─ ⚙️ Settings
              ├─ Places (add / edit / reorder / delete)
              ├─ Language (IT / EN)
              └─ Logout
```

- **Mobile-first only.** The app is designed for phone screens (~360–430 px wide). On desktop it simply shows the same centred phone-width layout.
- Large tap targets; the bottom sheet can be dismissed with a swipe or a close button.
- Accessible: semantic HTML, labelled form controls, sufficient colour contrast. The owner is shown with a text label/initial as well as colour.

## 5. Data model (Supabase / Postgres)

```sql
members (
  user_id     uuid primary key references auth.users,
  name        text not null            -- 'Nico' | 'Cri'
)

places (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  color       text not null,           -- hex, e.g. '#2EC07A'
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
  id          bigint generated always as identity primary key,
  date        date not null,
  time        time,
  emoji       text,
  title       text not null check (length(title) between 1 and 200),
  owner       text not null check (owner in ('nico','cri','both')),
  created_by  uuid references auth.users,
  updated_at  timestamptz not null default now()
)
create index on events (date);
```

- A `days` row exists only when a place or marker is set (sparse). Days with no row show as empty.
- **Row Level Security** is enabled on every table. Select/insert/update/delete are allowed only when
  `exists (select 1 from members where user_id = auth.uid())`.
- `supabase/schema.sql` contains the tables, RLS policies and the seed places.

## 6. Tech stack & hosting (all free)

| Concern | Choice |
|---|---|
| Frontend | Plain **HTML + CSS + JavaScript** (ES modules), no JS framework, no build step |
| UI framework | **Bootstrap 5.3** (CSS + JS bundle), loaded from a CDN at a **pinned version** (e.g. `https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css` and `https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js`) |
| Backend / DB / Auth | **Supabase** free tier (Postgres + Auth + RLS) |
| Supabase client | `@supabase/supabase-js` from a CDN, **pinned version** |
| Hosting | **GitHub Pages** (alternative: Cloudflare Pages), free |
| Sync | Data is re-fetched when the app opens or regains focus; no realtime in v1 |

### UI with Bootstrap

Bootstrap ships its own JavaScript bundle (`bootstrap.bundle.min.js`, which already includes Popper). It handles opening and closing the bottom sheet, the modals and the collapsible navbar, so `js/app.js` only has to call Bootstrap's API (e.g. `bootstrap.Offcanvas.getOrCreateInstance(el).show()`) and does not reimplement that behaviour.

| UI piece | Bootstrap component |
|---|---|
| Header (year, vacation counter, search, settings) | `navbar` with `fixed-top` / `sticky-top` |
| Day rows | `list-group` / `list-group-item` with `badge` for the night place and events |
| Owner colours | `badge` with custom colour classes: `.owner-nico` (green), `.owner-cri` (light blue), `.owner-both` (orange) |
| Day sheet | `offcanvas offcanvas-bottom` (a native bottom sheet on phones) |
| Event form, confirmations | `modal` (`modal-fullscreen-sm-down` on phones) |
| Forms (login, event, places) | `form-control`, `form-select`, `form-label`, `btn`, `input-group` |
| Search results | `list-group` inside an `offcanvas` or a `modal` |
| Messages / errors | `alert` and `toast` |

- `css/app.css` holds only the overrides: the owner and place colours, the today, weekend and holiday highlights and the sticky month headers. Theming uses Bootstrap's CSS variables (`--bs-*`).
- Dark mode: Bootstrap 5.3 supports `data-bs-theme="light|dark"`. A few lines in `js/app.js` set it to match the phone's setting (`prefers-color-scheme`), and the custom colours must stay readable in both modes.
- Bootstrap Icons (`bootstrap-icons`, also from a pinned CDN version) are optional, for the search, settings and add icons.

- The Supabase **anon key** is public by design and lives in the JS config. Security comes from RLS plus disabled sign-ups.
- Note: the Supabase free tier pauses a project after ~1 week without activity. Daily use keeps it active.

### Proposed file layout

```
index.html
manifest.webmanifest
sw.js
icons/                 app icons (192, 512, maskable)
css/app.css            overrides on top of Bootstrap (colours, highlights)
js/app.js              UI: day list, day sheet, forms, search, settings
js/db.js               all Supabase calls (auth, places, days, events)
js/holidays.js         Italian holidays + Easter computation
js/i18n.js             IT / EN strings and date formatting
js/config.js           Supabase URL + anon key
supabase/schema.sql    tables, RLS policies, seed data
```

### Code comments (required)

The owner has limited coding experience, so the code must be **commented heavily** and should read like a guided tour. These rules apply to every file (HTML, CSS, JS, SQL).

- **File header:** every file starts with a comment block that explains what the file is for, how it fits with the other files, and which files it uses or is used by.
- **Every function:** a comment above it explains, in plain language, what it does, why it exists, what each input means, what it returns, and when it gets called (e.g. "runs when you tap a day").
- **Step-by-step comments** inside longer functions, one short comment per logical step ("1. Load the events for this day", "2. Sort them by time", ...).
- **Explain the non-obvious:** whenever the code uses a concept a beginner may not know (`async`/`await`, promises, `fetch`, the DOM, event listeners, localStorage, service workers, CSS variables, Bootstrap classes and components, SQL `JOIN`, RLS policies), add a short explanation of what it is and why it's used here.
- **Plain language:** short sentences, no unexplained jargon or abbreviations. Comments are in **English**.
- **HTML:** comment each main section of the page (header, day list, modals) and say which JS code fills or controls it.
- **CSS:** comment each group of rules with what it changes on screen (e.g. "makes today's row stand out").
- **SQL (`supabase/schema.sql`):** explain every table, column, constraint and RLS policy, and say exactly where to paste or run the file in the Supabase dashboard.
- **Configuration:** `js/config.js` explains where to find the Supabase URL and anon key in the dashboard, and why the anon key is safe to make public.
- **"How to change" hints:** where a change is likely (colours, the default language, the holiday list, the seed places), add a comment like "To change Nico's colour, edit this value".
- Comments must stay accurate: when code changes, its comments are updated in the same change.

Clear and simple code comes first: comments explain the code, they don't make up for confusing code.

## 7. Non-goals (v1)

- Importing the Excel data
- Offline editing / offline sync
- Notifications or reminders
- Recurring events (birthdays, anniversaries)
- More than 2 users, roles or private events
- A desktop-specific layout
- Google / Apple Calendar sync
- Realtime live updates while both have the app open

## 8. Privacy

- `asset/Cri-Nico.xlsx` contains personal data and **must never be committed**.
  `asset/.gitignore` is currently empty: add `*.xlsx` (or ignore `asset/` entirely) before the first push.
- If the repo is public (needed for free GitHub Pages), nothing personal may be in it. All calendar data lives only in Supabase.

## 9. Acceptance checklist (v1 is done when…)

- [ ] Nico and Cri can each log in on their phones; any other account is blocked by RLS.
- [ ] The day list opens on today, with today, weekends and Italian holidays highlighted.
- [ ] Either user can set a day's night place; the other sees it after reopening the app.
- [ ] The vacation counter matches the number of vacation days in the year.
- [ ] Events can be created, edited and deleted with time, emoji, title and owner, and are coloured green / light blue / orange.
- [ ] Places can be managed in Settings.
- [ ] Search finds events and jumps to their day.
- [ ] The app can be installed to the home screen and opens standalone.
- [ ] The IT / EN toggle switches all text and dates.

## 10. Open questions

- Recurring yearly events (birthdays) in a later version?
- Should the vacation counter use the calendar year, or a custom period (e.g. a work year)?
- Should a day show who last changed the night place?
