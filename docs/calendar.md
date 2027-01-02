# 00 · Calendario — Shared Calendar (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: v1 spec · Last updated: 2026-11-28 · App id: `calendar` · Folder: `apps/calendar/`

## 1. Purpose

A private, shared calendar for **Cri** and **Nico** that replaces the Excel sheet
`asset/Cri-Nico.xlsx` (sheet `Cal-2026`). It keeps the same "one row per day" feel, but
runs on a phone, can be edited by both of us, and is always in sync.

It is the **landing page of 00**: opening 00 shows the calendar (see `../SPEC.md` §3).

The Excel file is only a reference for how the calendar works. **No data will be imported.**

### How the spreadsheet works today (reference)

| Column | Content | App equivalent |
|---|---|---|
| A | Date (`ddd, d mmm yyyy`); today and weekends highlighted, holidays in light green | Day row with highlighting |
| B | **Where we sleep that night**: `Cartabbia`, `Boffalora`, `Vacanza`, `-` (one value per day, shared) | Night place |
| B2 | Vacation counter (count of `Vacanza` days) | Vacation counter in the header |
| D | Events as free text separated by ` / `, often `emoji + text + time`, with a `Cri@` / `Nico@` prefix. Trips and guests are repeated over several days (e.g. "Luca", 🪸, 🐈‍⬛) | Structured events with owner, time, emoji, and an optional end date |

## 2. Who can use it

- Both **Nico** and **Cri** have access (`app_access` rows with app `calendar`, see `../SPEC.md` §2).
- Both can **see and edit everything**. There are no private events.

## 3. Features (v1)

### 3.1 Day list (main screen)
- A vertical, scrolling list with **one row per day**, like the spreadsheet.
- It **opens on today**: today is the first row. **All the text of today's row is magenta**.
- **Weeks start on Monday.**
- Each day is a **card** (rounded, small gap between days). Its left side is a **coloured date block**: light grey on normal days, light blue on **weekends**, light yellow on **holidays** (with dark green text on the whole card). A **3px line** separates the date block from the events: grey on normal days, blue on weekends, dark yellow on holidays; a holiday on a weekend looks like a holiday (holiday wins).
- Each row shows, on one line, **at the start** the date block (only day, always 2 digits, and weekday, e.g. `05 · lun` / `05 · Mon`: month and year are in the week label; on days before today all the row's text is **paler**, same colours), the day's events (grey text, personal ones with the owner name **nico / cri** right after the description, same look as it, e.g. `🍽️ · 20:30 · Cena Da Mario ·nico`: emoji, time and title separated by middle dots; one event per line), the holiday name (e.g. `Sant'Ambrogio`), and **at the right end** the non-emoji icons: the night place (small coloured badge / location pin), then the home / office icons (§3.9).
- After every **Sunday** there is a small dark-grey **week label** (event-description size, `#87898B`), on the right: week number (ISO, 2 digits), month and 2-digit year of the following Monday, e.g. `52-dic·26` / `52-dec·26`. There are no month or year rows.
- On opening, the **next 40 days** are drawn; scrolling **down** adds 60 more days at a time (future, across years).
- **Past switch:** a **clock button** (🕘) in the bottom bar, an on/off switch.
  - **Off** (when the app opens): the list starts on today; nothing before it. Searching for a past day still shows it.
  - **On** (button highlighted): the list glides down until all the past days of **this week and the previous one** are visible (the previous week's Monday is the first row). Then scrolling up (laptop) or dragging the list down (phone) shows earlier days, 60 days at a time.
  - Turning it off goes back to today and hides the past again.
- **Pull to reload** (past switch off only): at the very top of the list, pulling down (at least 80 px) reloads the page. A round arrow follows the finger and turns blue when letting go will reload. The browser's own pull-to-refresh is switched off (it doesn't exist in the installed app anyway).
- A "Today" button jumps back to today (with the past switch off, it also hides past days shown by a search).
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8). Top bar: title, search, ⋮. Bottom bar: ☰, past, today, filter.

### 3.2 Night place (per day)
- One **shared** value per day: where we both sleep that night.
- Either user can set, change or **clear** it (back to empty).
- It is chosen from an **editable list of places**, seeded with:

  | Place | Colour | Counts as vacation |
  |---|---|---|
  | ca (Cartabbia) | `#7FD3F7` light blue | no |
  | bo (Boffalora) | `#2EC07A` green | no |
  | afk (Vacanza) | `#FFA210` orange | **yes** |

  Place names are shown as saved, the same in Italian and English.
  | `-` | `#ADB5BD` grey | no |

- Each place has a **name**, a **colour** and a flag **counts as vacation**.
- Places are **fixed**: there are no settings for them (no add, rename, recolour, reorder or delete in the app).

### 3.3 Vacation counter (removed)
- Removed: counting the year's vacation days meant reading every day of the year when the app opens. The app now loads only the days it shows. The **counts as vacation** flag is still saved with each place, but nothing uses it.

### 3.4 Events
- Fields:
  - **date** (required): the day the event starts
  - **end date** (optional): leave empty for a normal **one-day event** (the default). Set it to make the event span **several days**.
  - **repeats every year** (optional switch, off by default): for birthdays, anniversaries and similar (see *Yearly events* below).
  - **time** (optional, `HH:MM`)
  - **emoji** (**required**, exactly **one** emoji such as 🚁 🍽️ 💻 🎂, typed with the phone's emoji keyboard or pasted into a small field on the same line as the title; anything else — text, two emoji — is refused with a red message)
  - **title** (optional, free text, max 200 characters; without a title the event shows just its emoji)
  - **description** (optional, free text, max 500 characters, its own field under the emoji/title line): shown after the title (and time) on the same line, at the holiday name's size and weight (`0.85em`, light); cut with "…" on the rows like the title
  - **owner** (required): `Nico`, `Cri` or `Both`; a new event starts as **Both**
  - **maybe** (optional switch, off by default): the event is not sure to happen. Its text is shown in **red** (`rgb(255, 0, 0)`), on every kind of row (weekend, holiday, today too); the owner name keeps its colour. Screen readers hear "maybe" after the owner's name.
- **Owner name:** the event's **text** (same size as the date) is **grey like the date** for everyone. A personal event has the owner's name, **nico** or **cri**, right after the description, joined by a middle dot and with the description's look (`🍽️ · 20:30 · Cena Da Mario ·nico`; with no description just `nico`); shared events have none. Screen readers hear the owner's name before each event.
- A day can have any number of events, one per line. Events lasting several days come first (top line); then events without a time, in creation order; events with a time follow, sorted by time.
- Events can be added, edited and deleted. Deleting asks for confirmation inside the app (no browser `confirm()`).
- **Duplicate:** in the form of an existing event, a copy button (next to Delete) turns the form into a **new** event with the same fields. Change what you need (usually the date) and tap Save: a new event is added, the original stays as it was. Cancel = no copy.

#### Multi-day events
- New events are one day long. In the event form, a **"Lasts several days"** switch shows the **end date** field.
- A multi-day event appears on **every day** from its start date to its end date.
- The end date can never be before the start date (checked by the form and by the database).
- Tapping the event on any of its days opens the same event. Editing or deleting it affects the whole range.

#### Yearly events
- In the event form, a **"Repeats every year"** switch makes the event appear on the same day and month **in every year**, from its start year onwards (not in earlier years).
- It is stored **once** in the database. When the app starts it loads **all** yearly events (there are only a few) and places them on the right day of every year shown.
- A yearly event cannot also last several days: the two switches exclude each other (checked by the form and by the database).
- **Editing, deleting and moving** a yearly event always applies to **every year**. There are no one-year exceptions; to change a single year, add a separate normal event for that year.
- **29 February:** in years without that day, the event shows on **28 February**.
- No age or anniversary number is shown (e.g. no "(35)").

#### Birthdays
- **"+ compleanno" / "+ birthday"** in the day sheet, under "+ Add event" (small, light grey with dark grey text), adds a **birthday**.
- A birthday is a yearly event that is always: emoji 🎂, description "compleanno", repeats every year, one day, **no time**, not "maybe", owner **Both**. The form shows only the **name** (title) and the **date**. Opening an existing birthday shows the same short form.
- On the day row and in the day sheet it looks like a normal event, but it is always **last** in its day.
- With the **filter** switch on, birthdays are hidden.
- It is marked in the database by `cal_events.birthday = true` (set only by this button; older yearly 🎂 events stay normal events). The database refuses a birthday that breaks the rules above.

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

### 3.5 Holidays
- Computed in the browser; nothing is stored in the database.
- **Italian national holidays:** 1 Jan Capodanno · 6 Jan Epifania · Pasqua (Easter Sunday, computed) · Lunedì dell'Angelo (Easter Monday, computed) · 25 Apr Liberazione · 1 May Festa del Lavoro · 2 Jun Festa della Repubblica · 15 Aug Ferragosto · 1 Nov Ognissanti · 8 Dec Immacolata · 25 Dec Natale · 26 Dec Santo Stefano
- **Local holiday:** 7 Dec Sant'Ambrogio (patron saint of Milan).
- The holiday name is shown on the day row (in the selected language), and the row is highlighted light yellow.
- The list lives in `apps/calendar/js/holidays.js`, with a comment showing how to add or remove one.

### 3.6 Search
- A search icon in the header opens a search field.
- Searches **event titles** across all dates (case-insensitive, partial match).
- Results are listed by date. A multi-day event appears once, with its date range. Tapping a result scrolls the day list to that day and highlights it.
- A **yearly event** appears once in the results, on its occurrence **closest in time to today**, past or future (e.g. a birthday 10 days ago shows last week's date, not next year's). If both are equally close, the future one is used.


### 3.7 Backup & restore
The free Supabase plan keeps **no automatic backups**, so the calendar has its own.
- **⚙️ Settings → "Download backup"** saves one file to the phone: `calendario-backup-YYYY-MM-DD.json`. It contains all places, days, events and home / office statuses (`work`; older backups without it still restore), plus the date it was made, the app id (`calendar`) and a format version number.
- **⚙️ Settings → "Restore from backup"** lets you choose such a file and **replaces all current calendar data** with its contents:
  1. The app checks the file is a valid calendar backup (and shows an error if not, without changing anything).
  2. It shows what the file contains (number of events, places and days, and the backup date) and asks for confirmation.
  3. It first **downloads a backup of the current data automatically**, so a wrong restore can be undone.
  4. It restores everything in **one database transaction** (`cal_restore_backup` function in `supabase/calendar.sql`). If anything fails, nothing is changed.
- **Reminder:** Settings shows the date of the last backup made on this phone. If it is more than **30 days** old (or never), a notification ("Backup due", `../SPEC.md` §3.9) with a download button suggests making one.
- Only calendar data is in this file. Other 00 apps have their own backup (if they need one).

### 3.8 Calendar-specific loading, dates and saving
The shared rules are in `../SPEC.md` (§3.4 loading / offline screen, §3.6 dates, §3.7 saving). For the calendar:
- The page loads with the shared turning circle (`../SPEC.md` §3.4). Only the search results show grey pulsing bars while they load.
- **Dates:** event days are `date` columns and event times are `time` columns (no time zone), so an event saved at 23:30 never jumps to another day. All date maths (adding days, moving a multi-day event, Easter, yearly events) uses `core/js/dates.js`.
- If you try to edit or move an event that the other person has **deleted** in the meantime, the app shows *"This event no longer exists"* and refreshes the day.

### 3.9 Home / office (per day and person)
- Each person has their **own** status per day: **from home** (pushpin, `bi-pin-angle-fill`) or **at the office** (padlock), **away for work** (*in trasferta*, plane taking off, `.icon-trip`), or nothing.
- On the day row, at the **right end**: Nico's icon in **green** (`--color-2-nico`), then Cri's in **blue** (`--color-2-cri`), each only if set. Screen readers hear e.g. "Nico: Da casa".
- **Tapping the home / office spot** (the last column of the card, also on days with nothing set) opens the day sheet with only **"Dove lavoro"**: *Da casa*, *In ufficio*, *In trasferta*, *nessuno*. Keyboard: **W** on a row.
- You set **only your own** status: the app knows who you are from your name in `members` (`Nico` / `Cri`). An account with another name sees a short note instead of the buttons.
- Choosing saves and **closes the sheet**; if saving fails, the sheet stays open with the red message. *nessuno* clears your status.

### 3.10 Garbage schedule
- **⋮ menu → "Rifiuti" / "Garbage"** (trash icon, `bi-trash3`) opens a read-only pop-up, without title bar or ✕: tap outside it to close it. On phones it slides up from the bottom, like the event form.
- A **table**: a header row with the weekdays that have a collection in at least one house (short names, Monday first; Saturday and Sunday are left out as they have none), then **one row per house**, Cartabbia and Boffalora, without their names (the icon colour tells them apart; screen readers still hear the name). Each cell has one icon per garbage type collected that day. A day without collection is an empty cell.
- The icons are blue on Cartabbia's row (`--color-2-cri`) and green on Boffalora's row (`--color-2-nico`). Screen readers hear each cell in words, e.g. "lunedì: Umido, Vetro".
- **No legend:** tapping an icon shows its name above it in a small label (a Bootstrap tooltip): umido, plastica, carta, vetro, residuo, pannolini. Tapping elsewhere or closing the pop-up hides it.
- The schedule is written in `apps/calendar/js/garbage.js` (`SCHEDULE`), not in the database. To change it, edit that file. The icons are Font Awesome Free pictures in `calendar.css` (`.waste-*`).

## 4. Screens & user flow

```
(00 front door: login) ──> Calendar day list
   header: ☰ menu · year · today · ⋮ (🔍 search · ⚙️ settings · 🕘 past)
        ├─ tap a day ──> Day sheet (panel sliding up from the bottom)
        │                 ├─ tap on the place badge's spot: ONLY the night place picker (incl. "none")
        │                 │  tap anywhere else on the row: only the events below
        │                 ├─ Events list (tap to edit)
        │                 └─ + Add event ──> Event form
        │                                     (date, "lasts several days" + end date,
        │                                      "repeats every year", time, emoji, title, owner)
        ├─ long-press + drag an event ──> drop on another day ──> "Moved — Undo"
        ├─ 🔍 Search ──> results ──> jump to day
        ├─ ⋮ → 🗑 Rifiuti ──> garbage schedule pop-up (read only, §3.10)
        ├─ ⚙️ Settings (calendar only)
        │     ├─ Places (add / edit / reorder / delete)
        │     └─ Backup: download / restore (+ last backup date)
        └─ ☰ menu (shared): other 00 apps · language · logout
```

- The day sheet closes with its **close button (✕)** or by **tapping outside it** (Bootstrap's standard behaviour). No swipe-to-close.
- Choosing a night place in the day sheet saves it and **closes the sheet** (if saving fails, the sheet stays open so you can tap again).
- The owner is shown on screen by the name after the description (nico / cri), and in words for screen readers. Drag and drop is never the only way to do something (the date field in the form does the same).

## 5. Data model (Supabase / Postgres)

All calendar tables start with **`cal_`** so they never clash with other 00 apps.
The shared tables `members` and `app_access` are described in `../SPEC.md` §5.

```sql
cal_places (
  id          bigint generated by default as identity primary key,
  name        text not null unique,
  color       text not null,           -- hex, e.g. '#8E7CC3'
  is_vacation boolean not null default false,
  sort        int not null default 0
)

cal_days (
  date         date primary key,
  place_id     bigint not null references cal_places(id) on delete restrict,
  updated_by   uuid references auth.users,
  updated_at   timestamptz not null default now()
)

cal_events (
  id          bigint generated by default as identity primary key,
  date        date not null,           -- start day
  end_date    date,                    -- null = one-day event
  yearly      boolean not null default false,  -- true = repeats every year on the same day and month
  time        time,
  emoji       text not null,           -- required (1–32 characters)
  title       text check (title is null or length(title) between 1 and 200),  -- optional
  owner       text not null check (owner in ('nico','cri','both')),
  maybe       boolean not null default false,  -- true = not sure it will happen (shown in red)
  birthday    boolean not null default false,  -- true = a birthday (§3.4): 🎂, "compleanno", yearly, no time, both
  created_by  uuid references auth.users,
  updated_at  timestamptz not null default now(),
  check (end_date is null or end_date >= date),
  check (not (yearly and end_date is not null))   -- a yearly event is always one day long
)
create index on cal_events (date);
create index on cal_events (end_date);

cal_work (
  date        date not null,
  person      text not null check (person in ('nico','cri')),
  mode        text not null check (mode in ('home','office','trip')),
  updated_at  timestamptz not null default now(),
  primary key (date, person)
)
```

- A `cal_days` row exists only when a place is set (sparse). Days with no row show as empty. Clearing the place deletes the row.
- `cal_work` is sparse too: one row per day and person, only when set; *nessuno* deletes it (§3.9).
- Loading a range of days fetches every event that **overlaps** it:
  `not yearly and date <= range_end and coalesce(end_date, date) >= range_start`.
- **Yearly events** are loaded separately, all at once, when the app starts (`where yearly`), and placed on each year's matching day in the browser (§3.4).
- **Row Level Security** is enabled on every `cal_` table. Select/insert/update/delete are allowed only when `has_app('calendar')` is true (the shared helper from `../SPEC.md` §5).
- **`cal_restore_backup(payload jsonb)`**: used by Restore (§3.7). It first checks `has_app('calendar')`, then, in one transaction, deletes all calendar events, home / office statuses, days and places, inserts the ones from the backup (keeping their ids), and resets the id counters so new rows don't clash. If any step fails, the whole restore is cancelled.
- Ids use `generated by default` (not `always`) so a restore can put back the original ids.
- `supabase/calendar.sql` contains these tables, their RLS policies, `cal_restore_backup()` and the seed places. It is run **after** `supabase/00-core.sql`.

## 6. UI, libraries and colours

### 6.1 Extra library
Besides the shared libraries (`../SPEC.md` §6.1), the calendar uses **SortableJS** (jsDelivr CDN, pinned version) for drag and drop of events between days, because the browser's built-in drag and drop does not work with touch on phones. It is loaded only by `apps/calendar/index.html`.

### 6.2 Bootstrap components

| UI piece | Bootstrap component |
|---|---|
| Header (☰, year, search, settings) | `navbar` with `sticky-top` |
| Day rows | `list-group` / `list-group-item`, `badge` for the night place; events are plain text buttons |
| Owner name | inside `.event-desc`, after the description (" ·nico" / " ·cri"); event text `--color-both` |
| Day sheet | `offcanvas offcanvas-bottom` (a panel that slides up from the bottom) |
| Event form, confirmations | `modal` (event form: bottom sheet on phones, see calendar.css) |
| Forms (event, places) | `form-control`, `form-select`, `form-check form-switch`, `form-label`, `btn`, `input-group` |
| Search results | `list-group` inside an `offcanvas` or a `modal` |
| Messages / "Undo" | notifications (`showNotice()` and `showToast()` in `core/js/ui.js`, `../SPEC.md` §3.9) |
| Loading screen | `spinner-border` (search results: `placeholder-glow`) |

### 6.3 Calendar colours
Defined, like every 00 colour, in the single colour block at the top of **`core/css/base.css`** (`../SPEC.md` §6.3), in the "Calendar" group:

| Variable | Used for | Value |
|---|---|---|
| `--color-2-nico` | Nico's "N" badge | `#2EC07A` green (same as BO) |
| `--color-2-cri` | Cri's "C" badge and home / office icons | `#268EBB` blue (fixed for everyone) |
| `--color-both` | All event text | the same grey as the dates (Bootstrap's `--bs-secondary-color`) |
| `--color-holiday` | Date block of holiday rows | `#FFE30042` light yellow (yellow at 26%) |
| `--color-holiday-stripe` | Holiday line right of the date block (3px) | `#FFD000` dark yellow |
| `--color-weekend` | Weekend line right of the date block (3px) | `var(--color-dark)` (#268EBB) blue |
| `--color-holiday-text` | All the text of holiday rows | `#173D2B` dark green |
| `--color-today` | All the text of today's row | `#FF00FF` magenta |
| `--color-place-text` | Text on the night-place badges | `#FFFFFF` white |

- **Main colours per person:** `--color-dark-plus`, `--color-dark`, `--color-light` are Cri's blues (#03618A, #268EBB, #D6F3FF); when Nico is logged in they become #12834D, #2EC07A, #B7E1CD (`:root[data-person="nico"]` in `core/css/base.css`). The weekend background is `var(--color-light)`.
- **Place colours:** CA = `--color-place-ca` (Cri's dark #268EBB) and BO = `--color-place-bo` (Nico's dark #2EC07A), the same for everyone, set in `core/css/base.css`. Other places (e.g. vacation) keep their colour from the database.

### 6.4 Files

```
apps/calendar/
  index.html           the calendar page (landing page of 00)
  calendar.css         calendar-only styles (uses the colour variables from core/css/base.css)
  js/app.js            UI: day list, day sheet, forms, drag & drop, search, settings
  js/db.js             calendar Supabase calls (places, days, events, backup/restore)
  js/event-form.js     the event pop-up form: add, change, delete an event
  js/holidays.js       Italian holidays + Sant'Ambrogio + Easter computation
  js/garbage.js        the weekly garbage schedule (Cartabbia, Boffalora) and its pop-up
  js/strings.js        calendar IT / EN texts (added to the shared ones from core/js/i18n.js)
supabase/calendar.sql  cal_ tables, RLS policies, cal_restore_backup(), seed places
```

## 7. Non-goals (v1)

- Importing the Excel data
- Offline editing / offline sync (offline shows the loading circle only)
- Notifications or reminders
- Repeat patterns other than yearly (weekly, monthly…), one-year exceptions to a yearly event, and showing ages / anniversary numbers
- Showing who last changed a day's place (`updated_by` is saved in the database but not shown)
- Private events
- Google / Apple Calendar sync
- Realtime live updates while both have the app open
- Automatic scheduled backups (backups are manual, with a reminder)

## 8. Acceptance checklist (calendar v1 is done when…)

- [ ] Opening 00 after login shows the calendar starting on today.
- [ ] Days before today appear only while the clock (past) switch is on; turning it on moves the list to the previous week's Monday, and earlier days load 60 at a time when scrolling up; turning it off hides them again; with it off, pulling down at the top of the list reloads the page.
- [ ] The day list shows today, weekends and holidays (incl. Sant'Ambrogio) highlighted, weeks starting Monday.
- [ ] Either user can set or clear a day's night place; the other sees it after reopening the app.
- [ ] Tapping the right end of a row sets your own home / office status; the row shows Nico's icon in green and Cri's in light blue; the other sees it after reopening the app.
- [ ] Events can be created, edited and deleted with time, emoji, title and owner; the text is grey, personal events have an N (Nico) / C (Cri) badge between the emoji and the text.
- [ ] A multi-day event shows on every day of its range.
- [ ] A yearly event shows on the same day in every year from its start year (on 28 Feb when 29 Feb doesn't exist); editing, moving or deleting it affects every year; search shows its occurrence closest to today.
- [ ] An event can be moved by changing its date and by long-press drag and drop; "Undo" puts it back.
- [ ] An event saved late in the evening stays on the correct day.
- [ ] Places are fixed; CA and BO badges have their fixed colours.
- [ ] Search finds events and jumps to their day.
- [ ] ⋮ → Rifiuti shows the weekly garbage table for Cartabbia (blue icons) and Boffalora (green icons), and tapping an icon shows its name.
- [ ] A backup can be downloaded and restored; an invalid file changes nothing.
- [ ] A user without `calendar` access is blocked by RLS and is not shown the calendar.

## 9. Decisions on former open questions

- **Recurring yearly events:** included in v1 as *Yearly events* (§3.4). No ages / anniversary numbers.
- **Who last changed the night place:** not shown (§7).

No open questions remain.
