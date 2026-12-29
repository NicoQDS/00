# 00 · Patrimonio — Net Worth (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **spec agreed, not built yet** · Last updated: 2026-12-16 · App id: `networth` · Folder: `apps/networth/`
>
> **Privacy:** this repo is public. No real amounts or account numbers go in
> this file, in the code or in any commit: they live only in Supabase (behind the login).
> The code has only generic item names (`apps/networth/js/items.js`); which banks and funds they
> are is in the items' notes, in Supabase.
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
- Both can see everything; for now nobody can change anything in the app (§3.4). One shared page, not one per person.

## 3. Features (v1)

### 3.1 Page layout
- UI inspired by `asset/net worth inspiration.webp`, but in the app's **light** theme,
  same font and sizes as Calendario / Spesa, **one column** on the phone.
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8). Top bar: title **Patrimonio** (big, bold).
- Bottom bar: **☰**, in the same place as in every app.
- Between them, the **cards** (white, rounded corners, thin light-grey border), top to bottom:
  Total (§3.2), Categories (§3.3). They fill the screen down to the bottom bar: the extra height
  goes **70% to the area chart, 30% to the donut**. On a small screen the page scrolls.
- **Text colour**: grey, never black, in the cards, the forms and the ⋮ menu; only the coloured
  texts (total, percentages, range pills, negative values) differ.

### 3.2 Total card
- The total in big numbers, without a label: `€ 123.456` (Italian format: dot for thousands,
  no decimals), **green for Nico, light blue for Cri** (who is logged in).
- Six **range pills** under the total: **6M**, **1A** (default, last 12 months), **2A**, **3A**,
  **5A** and **Max** (in English **1Y**, **2Y**…). Like the bottom bar's buttons: text in the
  profile's main colour, the chosen one a pill filled with its light colour, the others with a
  border in that light colour.
- **Stacked area chart**: one coloured area per category (§3.3, same colours) over the saved
  months (§3.5), so the top edge is the net worth. Values on the left axis (`50k`, `100k`…)
  starting from 0, month labels at the bottom (`gen 26`), a legend under it.
- A category below zero in a month (debts) is drawn under the 0 line; then a dark line shows
  the net worth itself.
- A month stores its values by the item's **key** (§3.4). An item since removed from the code is a
  grey area, **Non suddiviso**; changing a name changes nothing.
- Tapping a month shows a thin line and a small box: month, total and each category's value.
- **Sample data**: while the database has no amounts (all 0) and no saved months, the page shows made-up
  numbers (`apps/networth/js/sample.js`), with a small **Dati di esempio** under the total. They are
  never saved, and disappear with the first real amount or month (2026-12-29).
- With amounts but no saved months the chart is empty: the chosen range up to this month, at 0.
- Drawn with plain SVG: no new library.

### 3.3 Categories card
- No title.
- A **donut chart** (2026-12-29, before: horizontal bars), one slice per category,
  biggest first, clockwise.
- A thin line, in the slice's colour, joins each slice to its **label**: the name, and under it the percentage
  (`38%`) and the euros. Each label is
  straight in front of the middle of its slice, almost touching the ring; the line is short and points from the
  donut's centre to the label. The donut is turned so that all the labels fit, with the biggest
  slice towards the top (right). When that can't work (e.g. two tiny slices next to each other) the labels are
  in the four corners, or at the two sides.
- All four categories are always shown: one without a slice is written under the donut (one worth 0 with
  `0%` and `€ 0`). With everything at 0 the ring is grey.
- Percentages are in the category's colour, not bold. The euros are grey.
- A category's value is the total of its lines (§3.4), **debts included** (Immobili = home + mortgage),
  so the euros add up to the net worth and the percentages to 100%.
- A category below zero shows only its name and value, in red (`#FF0000`): no slice, no percentage (the others'
  percentages don't count it).
- Categories (fixed list in v1, Italian names): **Immobili**, **Liquidità** (`banche` in the database), **Portafoglio**,
  **Previdenza**. Each has a fixed colour in `core/css/base.css`.

### 3.4 Items (the snapshot)
- **Not shown one by one**: the cards with each category's items were removed (2026-12-29). The items
  are only used for the total (§3.2), the chart and the categories card (§3.3).
- **The items are fixed in the code** (`apps/networth/js/items.js`, 2026-12-29): the app can't add,
  rename, move or delete them. One line per item:
  | # | Field | Where | Notes |
  |---|---|---|---|
  | 1 | Key | code | the database finds the amount by it, so it never changes |
  | 2 | Name (Italian and English), generic: no names of banks or funds | code | only a label in the code |
  | 3 | Category | code | the category it counts in |
  | 4 | Counts as: 100% / 50% | code | half of a 50% item counts |
  | 5 | Note, optional (e.g. which banks), one text for both languages | **database**, changed only in Supabase | not read by the app |
  | 6 | Amount in € (negative for debts) | **database**, 0 until saved | |
  | 7 | Updated on (date) | database, set automatically when the amount changes | |
- **Debts** are negative amounts, so they lower the total.
- The total of everything is only in the total card (§3.2).
- **Nothing can be typed in for now** (2026-12-29): how the amounts are entered is still to be decided.

### 3.5 Saved months
- No History card (removed 2026-12-29): the saved months are only in the chart (§3.2).
- **Salva mese is removed for now** (2026-12-29): the app has no way to save a month; how months
  are added is still to be decided. The table `nw_months` stays, and the chart (§3.2) shows its rows.

### 3.6 Starting data
- Clean restart (2026-12-29): the data imported from the Excel file is deleted. The items are
  in the code (§3.4), their amounts start from 0; no months yet (§3.5).

## 4. Non-goals (v1)

- The **CHF-EUR** sheet, other currencies, exchange rates.
- The free-text notes at the bottom of the NetWorth sheet and the Excel cell comments.
- From the inspiration image: side menu, Insights / Reports, Diversification score,
  "Top x% in country", Transactions, "Get Pro", the COST column (no cost data exists).
- Automatic bank data, automatic monthly save, a dark theme.
- Backup & restore (can be added later like the calendar's).

## 5. Data model (Supabase / Postgres)

New file `supabase/networth.sql`, same style as `supabase/lists.sql`. Every table: RLS on,
read and write only when `has_app('networth')` is true. The live database is old, so the
tables are created by Nico in the Supabase SQL editor **before** the push.

**`nw_items`** — today's amount of each item (§3.4). The app uses only `name` (= the item's key),
`amount` and `as_of`; `note` is only for reading in Supabase; `category` and `share` are copied from the code, `sort` is not used.
| Column | Type | Rules |
|---|---|---|
| `id` | bigint identity | primary key |
| `category` | text | one of `immobili`, `banche`, `portafoglio`, `previdenza` |
| `name` | text | 1–50 characters |
| `amount` | numeric(14,2) | not null; negative = debt |
| `share` | numeric(3,2) | `1`, `0.5` or `0`; default `1` |
| `note` | text | null or 1–100 characters |
| `as_of` | date | set to today whenever `amount` changes |
| `sort` | int | order inside the category, default 0 |

**`nw_months`** — the history (§3.5)
| Column | Type | Rules |
|---|---|---|
| `month` | date | primary key, always the 1st of the month |
| `net_worth` | numeric(14,2) | not null |
| `items` | jsonb | the counted value of each line that month: `{"<item key>": 1234.56, …}` |

Adding or renaming an item in the code needs no database change.

## 6. Files

| File | What |
|---|---|
| `apps/networth/index.html` | the page (copied from `apps/lists/index.html`) |
| `apps/networth/networth.css` | card and chart styles |
| `apps/networth/js/app.js` | loads data, draws the cards |
| `apps/networth/js/db.js` | Supabase reads and writes |
| `apps/networth/js/items.js` | the fixed list of items (§3.4) |
| `apps/networth/js/sample.js` | made-up numbers shown while the database is empty (§3.2) |
| `apps/networth/js/chart.js` | the SVG charts: stacked areas (§3.2) and donut (§3.3) |
| `apps/networth/js/strings.js` | Italian / English texts |
| `core/js/apps.js` | new `networth` entry in `APPS` |
| `core/css/base.css` | category and up/down colours |
| `supabase/networth.sql` | tables and RLS (§5) |
| `sw.js` | new files in the cache list, `APP_VERSION` raised |

## 7. Acceptance checklist (net worth v1 is done when…)

- [ ] Patrimonio appears in the ☰ menu after Spesa for both Nico and Cri.
- [ ] The total card shows the total and the chart by category; the range pills (**6M** … **Max**) change the months; tapping a month shows its total and each category.
- [ ] The categories' percentages add up to 100%.
- [ ] Nothing can be changed in the app; a 50% line adds half its amount, a negative line is subtracted.
- [ ] Changing an amount updates its date (`as_of`, not shown) to today.
- [ ] A user without `networth` access is blocked by RLS and is not shown the page.
- [ ] No real amount is in the repo (`git grep` of a few real numbers finds nothing).

## 8. Decisions on former open questions

Open: how amounts are entered (§3.4) and how a month is saved (§3.5).

- ~~Q1~~ Category names Immobili, Banche, Portafoglio, Previdenza: **yes** (2026-12-16);
  Banche is shown as **Liquidità** (2026-12-29).
- ~~Q2~~ The 50% of the shared account is **permanent**: "counts as" stays a fixed choice
  (100% / 50% / 0%), no free percentage (2026-12-16).
- ~~Q5~~ **Everything** in `asset/` stays out of git: `asset/.gitignore` ignores every file
  except itself (2026-12-16).
- ~~Q3~~ Info lines (e.g. the interest rate): **no longer used**, they are in the notes (2026-12-29).
- ~~Q4~~ **No change badges** anywhere: the Excel has none (2026-12-16).
