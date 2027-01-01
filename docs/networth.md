# 00 · Patrimonio — Net Worth (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **built** · Last updated: 2027-01-01 · App id: `networth` · Folder: `apps/networth/`
>
> **Privacy:** this repo is public. No real amounts or account numbers go in
> this file, in the code or in any commit: they live only in Supabase (behind the login).
> The accounts' names (banks, funds) are only in Supabase too (§3.4).
> All numbers below are made-up examples.

## 1. Purpose

A **net worth tracker** that replaces the Excel file `asset/net worth-chf-eur.xlsx`
(never committed). It is the third app in the ☰ menu, after Spesa, named **Patrimonio**
(English: *Net worth*), icon `bi-graph-up`:
```
CALENDARIO
SPESA
PATRIMONIO
```

### How the spreadsheet works today (reference)
Only two sheets are used (the CHF-EUR sheet is out of v1, §4):
- **NetWorth** — the *snapshot*: today's value of everything, grouped by category
  (Real Estate, Liquidity, Portfolio, Retirement). Each line has a name, an amount, the date it
  was last updated and sometimes a note. The total is a sum with special rules:
  - debts (the mortgage) are negative amounts;
  - one shared account counts for **half** its amount;
  - some lines are information only and count **zero** (e.g. an interest rate).
- **NetWTrck** — the *history*: one row per month (Month, Net worth, and the values of six
  main lines: current account, securities, to be invested, pension funds, mortgage),
  plus a line chart of net worth over time.

## 2. Who can use it

- Both **Nico** and **Cri** (`app_access` rows with app `networth`, see `../SPEC.md` §2).
- **One net worth per person** (2026-12-29): each has their own accounts and values. Both can
  **see** each other's (2027-01-01, §3.6), but change only their own: the database enforces it. Cri's list of accounts is still to be decided (§8).

## 3. Features (v1)

### 3.1 Page layout
- UI inspired by `asset/net worth inspiration.webp`, but in the app's **light** theme,
  same font and sizes as Calendario / Spesa, **one column** on the phone.
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8). Top bar: title **Patrimonio** (big, bold).
- Top bar, right end: **+** opens the form (§3.4). Bottom bar: **☰**, in the same place as in every app, then the
  **clock**, which opens the history (§3.5), the **person** and the **two people** (§3.6). Someone without accounts has no +.
- Between them, the **cards** (white, rounded corners, thin light-grey border), top to bottom:
  Total (§3.2), Categories (§3.3). They fill the screen down to the bottom bar: the extra height
  goes **70% to the area chart, 30% to the donut**. On a small screen the page scrolls.
- **Text colour**: grey, never black, in the cards, the forms and the ⋮ menu; only the coloured
  texts (total, percentages, range pills, negative values) differ.

### 3.2 Total card
- The total in big numbers, without a label: `€ 123.456,78` (Italian format: dot for thousands,
  always 2 decimals, half as big as the rest and not bold; everywhere else on the page whole euros), **green for Nico, light blue for Cri** (who is logged in).
- In the card's top right corner, a tiny grey **badge** with the date of the newest saved day (`30 dic 2026`; 2026-12-30),
  the same look as the form's `%` cells. Not with nothing saved.
- Under the total, small: whose net worth it is (**Nico**, **Cri** or **Nico + Cri**).
- Six **range pills** under the total: **6M**, **1A** (last 12 months), **2A**, **3A**,
  **5A** and **Max** (default, every saved day) (in English **1Y**, **2Y**…). Like the bottom bar's buttons: text in the
  profile's main colour, the chosen one a pill filled with its light colour, the others with a
  border in that light colour.
- **Stacked area chart**: one coloured area per category (§3.3, same colours) over the saved
  days (§3.5), so the top edge is the net worth. Values on the left axis (`50k`, `100k`…)
  starting from 0, dates at the bottom (`gen 26`; `29 dic` when 120 days or fewer are shown).
- A category below zero on a day (debts) is drawn under the 0 line; then a dark line shows
  the net worth itself.
- **Every saved day is a point**, at its true distance from the others.
- Tapping a day shows a thin line and a small box: date, total and each category's value.
  The box is halfway up the chart, on the side of the line with more room.
  Sliding a finger along the chart moves both from day to day; sliding up or down scrolls the page.
- **Animation**: the areas appear from left to right (1 second) when the page opens, when the range
  changes and after saving or deleting a day. None on a phone set to reduce motion.
- **Nothing saved**: everything is 0, with the empty chart (2027-01-01; before: made-up numbers).
- Drawn with plain SVG: no new library.

### 3.3 Categories card
- No title.
- A **donut chart** (2026-12-29, before: horizontal bars), one slice per category,
  biggest first, clockwise. The space between two slices is 3 pixels wide all along.
- A thin line, in the slice's colour, joins each slice to its **label**: the name, and under it the percentage
  (`38%`) and the euros. Each label is
  straight in front of the middle of its slice, almost touching the ring; the line is short and points from the
  donut's centre to the label. The donut is turned so that all the labels fit, with the biggest
  slice towards the top (right). When that can't work (e.g. two tiny slices next to each other) the labels are
  in the four corners, or at the two sides.
- **Animation**: the slices open together like a fan, clockwise (0.9 seconds), then the lines and labels appear:
  when the page opens and after saving or deleting a day. None on a phone set to reduce motion.
- All four categories are always shown: one without a slice is written under the donut (one worth 0 with
  `0%` and `€ 0`). With everything at 0 the ring is grey.
- Percentages are in the category's colour, not bold. The euros are grey.
- A category's value is the total of its accounts (§3.4) on the newest saved day, **debts included** (Immobili = home + mortgage),
  so the euros add up to the net worth and the percentages to 100%.
- A category below zero shows only its name and value, in red (`#FF0000`): no slice, no percentage (the others'
  percentages don't count it).
- Categories (fixed list in v1, Italian names): **Immobili**, **Liquidità** (`banche` in the database), **Portafoglio**,
  **Previdenza**. Each has a fixed colour in `core/css/base.css`.

### 3.4 The form: the only input
- The **+** in the top bar opens **Inserisci valori**. The **date**, on the first line, starts on today; a past day can be chosen, never a future one
  (2026-12-30; before: always today).
  One line per account, under its category: the name (and a short description in smaller letters, like the calendar's), the
  **amount** and the **% to be considered** (0–100).
- It starts from the values saved on that date, or the last ones before it (the first time: empty and 100%). An empty amount is 0.
- Inside a category the accounts are in order of amount, the biggest first (debts last); equal amounts keep the order of
  `nw_accounts.sort`. The order doesn't change while typing.
- Numbers are typed the Italian way (`1.234,56`). A wrong field turns red and nothing is saved.
- An account counts as amount × %. The total and the categories are worked out, never saved.
- **Debts** (the mortgage) are typed as a normal number, with `€ −` before it, and saved as negative.
- **Rate**: an account can pay "TUR + something" (e.g. TUR + 0,15%). It's shown after the account's
  name, small like a description (`2,30%` with an **ⓘ**: tapping it shows `TUR 2,15% + 0,15%`), and saved for a
  future use; it never counts in the total. Nobody types it: the form reads that day's TUR (the ECB's main
  refinancing rate) from the ECB's public data service (`js/rate.js`). If the ECB doesn't answer, the values are
  saved anyway, with that day's rate left empty (or as already saved for that day);
  the ⓘ then says **TUR non raggiungibile**.
- **Salva** saves every line under the chosen date; a day that already has values is replaced.
- The **list of accounts** is only in Supabase (`nw_accounts`, §5): the app can't add, rename or delete one.

### 3.5 Saved days
- Each save is one day, and one point on the chart (§3.2). A past day is added or corrected
  by choosing its date in the form.
- The total in big numbers and the donut show the newest saved day.
- **Storico** (2026-12-30): the clock in the bottom bar opens the list of the saved days, newest first, each with its
  date and net worth (not bold), on lines 36px tall. Tapping a day opens it in the form, to look at its values or correct them.
- **Elimina** (2026-12-30): when the chosen date has saved values, the form has a red button that deletes the whole
  day for good, after asking inside the form (with the date).

### 3.6 Nico, Cri, and the two together (2027-01-01)
- The page opens on the net worth of who is logged in.
- The **person** in the bottom bar (`bi-person`) switches to the other person's net worth and back.
- The **two people** (`bi-people`) show the **aggregate** net worth, the two added up; tapping again goes back to one's own.
- The button that is on is a filled pill. The total, both charts, the date badge and the history follow the choice.
- The two may save on different days: on each day saved by either, each person counts with their newest values up to
  that day (0 before their first).
- The other person's net worth and the aggregate are only to look at: no **+**, and the history's lines can't be tapped.

### 3.7 Starting data
- Clean restart (2026-12-29): new empty tables; the old ones (`nw_items`, `nw_months`) are no longer used.
- Each person's accounts are added with a private script, never committed.

## 4. Non-goals (v1)

- The **CHF-EUR** sheet, other currencies, exchange rates.
- The free-text notes at the bottom of the NetWorth sheet and the Excel cell comments.
- From the inspiration image: side menu, Insights / Reports, Diversification score,
  "Top x% in country", Transactions, "Get Pro", the COST column (no cost data exists).
- Automatic bank data, automatic monthly save, a dark theme.
- Backup & restore (can be added later like the calendar's).

## 5. Data model (Supabase / Postgres)

File `supabase/networth.sql`. Every table: RLS on; only when `has_app('networth')` is true, each person reads
everyone's rows and writes only their own. The tables are created by Nico in the Supabase SQL editor **before** the push.

**`nw_accounts`** — each person's list of accounts (read-only for the app)
| Column | Type | Rules |
|---|---|---|
| `id` | bigint identity | primary key |
| `user_id` | uuid | whose it is |
| `name` | text | 1–50 characters, unique per person and category |
| `name_it` | text | optional: the name when the app is in Italian (`Mutuo`) |
| `description` | text | optional, 1–50 characters |
| `category` | text | one of `immobili`, `banche`, `portafoglio`, `previdenza` |
| `is_debt` | boolean | `true` = saved as a negative amount |
| `rate_spread` | numeric(5,3) | added to the TUR, e.g. `0.15`; null = no rate |
| `sort` | int | order inside the category when amounts are equal (e.g. the first time) |

**`nw_entries`** — the values, one row per account per saved day
| Column | Type | Rules |
|---|---|---|
| `user_id` | uuid | filled in by itself; must be the account's owner |
| `account_id` | bigint | the account; primary key together with `day` |
| `day` | date | the day the value belongs to |
| `amount` | numeric(14,2) | negative = debt |
| `percent` | numeric(5,2) | 0–100, default 100 |
| `rate` | numeric(6,3) | the account's rate that day, or null |

## 6. Files

| File | What |
|---|---|
| `apps/networth/index.html` | the page (copied from `apps/lists/index.html`) |
| `apps/networth/networth.css` | card and chart styles |
| `apps/networth/js/app.js` | loads data, draws the cards |
| `apps/networth/js/db.js` | Supabase reads and writes |
| `apps/networth/js/entry-form.js` | the form (§3.4) |
| `apps/networth/js/history.js` | the list of saved days (§3.5) |
| `apps/networth/js/rate.js` | reads the TUR from the ECB (§3.4) |
| `apps/networth/js/values.js` | typed numbers and totals; checked by `tests/networth.test.js` |
| `apps/networth/js/chart.js` | the SVG charts: stacked areas (§3.2) and donut (§3.3) |
| `apps/networth/js/strings.js` | Italian / English texts |
| `core/js/apps.js` | new `networth` entry in `APPS` |
| `core/css/base.css` | category and up/down colours |
| `supabase/networth.sql` | tables and RLS (§5) |
| `sw.js` | new files in the cache list, `APP_VERSION` raised |

## 7. Acceptance checklist (net worth v1 is done when…)

- [ ] Patrimonio appears in the ☰ menu after Spesa for both Nico and Cri.
- [ ] The total card shows the total and the chart by category; the range pills (**6M** … **Max**) change the period; tapping a day shows its total and each category.
- [ ] The categories' percentages add up to 100%.
- [ ] The form starts from the last values; saving adds the chosen day's point, saving again the same day replaces it.
- [ ] A 50% account adds half its amount; the mortgage is subtracted.
- [ ] Saving also stores the rate (TUR + 0,15%), read online, in `nw_entries.rate`.
- [ ] Nico and Cri each start on their own values, can see the other's and the aggregate (§3.6), and change only their own.
- [ ] With nothing saved everything is 0.
- [ ] A user without `networth` access is blocked by RLS and is not shown the page.
- [ ] No real amount is in the repo (`git grep` of a few real numbers finds nothing).

## 8. Decisions on former open questions

Open: Cri's list of accounts.

- ~~Q1~~ Category names Immobili, Banche, Portafoglio, Previdenza: **yes** (2026-12-16);
  Banche is shown as **Liquidità** (2026-12-29).
- ~~Q2~~ The 50% of the shared account is now a free percentage, typed in the form
  and saved with each day (2026-12-29; before: a fixed choice).
- ~~Q5~~ **Everything** in `asset/` stays out of git: `asset/.gitignore` ignores every file
  except itself (2026-12-16).
- ~~Q3~~ Info lines (e.g. the interest rate): **no longer used**, they are in the notes (2026-12-29).
- ~~Q4~~ **No change badges** anywhere: the Excel has none (2026-12-16).
