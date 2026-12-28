# 00 · Patrimonio — Net Worth (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **spec agreed, not built yet** · Last updated: 2026-12-16 · App id: `networth` · Folder: `apps/networth/`
>
> **Privacy:** this repo is public. No real amounts, account numbers or personal notes go in
> this file, in the code or in any commit. Real data lives only in Supabase (behind the login).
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
  main lines: current account, securities, to be invested, FondApi, Fonte, mortgage),
  plus a line chart of net worth over time.

## 2. Who can use it

- Both **Nico** and **Cri** (`app_access` rows with app `networth`, see `../SPEC.md` §2).
- Both can see and edit everything. One shared page, not one per person.

## 3. Features (v1)

### 3.1 Page layout
- UI inspired by `asset/net worth inspiration.webp`, but in the app's **light** theme,
  same font and sizes as Calendario / Spesa, **one column** on the phone.
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8). Top bar: title **Patrimonio** (big, bold), and at the right, icons
  only without a frame, a **+** button (new line, §3.4) and a **⋮** menu with **Salva mese** (§3.5).
- Bottom bar: **☰**, in the same place as in every app.
- Between them, the **cards** (white, rounded corners, thin light-grey border), top to bottom:
  Total (§3.2), Categories (§3.3), Assets (one card per category, §3.4), History (§3.5).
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
- A month stores its values by line **name**, not category: each name is looked up among today's
  lines. What can't be placed (months with only the total, lines renamed or deleted since,
  a corrected net worth) is a grey area, **Non suddiviso**.
- Tapping a month shows a thin line and a small box: month, total and each category's value.
- Drawn with plain SVG: no new library.

### 3.3 Categories card
- No title.
- One row per category, biggest first: name, horizontal bar, percentage (`38%`), euros.
  The biggest category's bar is full width, the others in proportion; both ends are half
  circles, so the smallest bar is a full circle.
- Percentages are in the profile's main colour, like the total: green for Nico, light blue
  for Cri. Names are grey, like the euros.
- A category's value is the total of its lines (§3.4), **debts included** (Immobili = home + mortgage),
  so the euros add up to the net worth and the percentages to 100%.
- A category below zero shows only its name and value, in red (`#FF0000`): no bar, no percentage (the others'
  percentages don't count it).
- Categories (fixed list in v1, Italian names): **Immobili**, **Liquidità** (`banche` in the database), **Portafoglio**,
  **Previdenza**. Each has a fixed colour in `core/css/base.css`.

### 3.4 Assets cards (the snapshot)
- One card per category, like the other cards of the page, with half the usual gap between them.
  All the text has the same size as in the categories card; only the tags are smaller.
- The cards are in a **2 × 2 grid**: two per row, the same width; the cards of a row are as tall
  as the taller one.
- **No amounts in euros** (2026-12-29): a category's total is in the categories card (§3.3),
  a line's amount is in its form (tap the line). Only info lines show their value, at the right.
- First row, in bold: the **category**, in the colour of the category's bar (§3.3).
- Then one row per line.
- One line per item:
  | # | Field | Required | Shown as |
  |---|---|---|---|
  | 1 | Name | **yes** | left, normal text |
  | 2 | Category | **yes** | first row, once per card |
  | 3 | Amount in € (negative for debts) | **yes** | only in the item form |
  | 4 | Counts as: 100% / 50% / 0% | yes, default 100% | small grey "50%" or "info" next to the name when not 100%; "100%" too when another line of the card has the same name |
  | 5 | Updated on (date) | set automatically when the amount changes | not shown (kept in the database) |
  | 6 | Note | no | a small **ⓘ** after the name; tap ⓘ → a small label with the note; tap the label → the item form |
- **Debts** (negative amounts): same colour as the other lines.
- **Info lines** (Counts as 0%, e.g. an interest rate): the whole line is grey, the value is
  shown as a plain number without € (e.g. `2,80`), and it is never added to any total or
  to the categories card.
- **An info line about another line** of the same category (they share a word of 4+ letters:
  "Tasso del mutuo" → "Mutuo") has no line of its own: it's a small **ⓘ** after that line's name.
  Tap ⓘ → a small label with only what's new in its name, and its value (`Tasso: 2,80`); tap the label → its item form.
- The total of everything is only in the total card (§3.2).
- **Tap a line** → item form (same look as Spesa's item form): name, category, amount,
  counts as, note. Save, cancel, delete (with an in-app confirmation).
- **+** in the top bar opens the same form, empty.

### 3.5 History card (months)
- Title "Storico". One line per saved month, newest first: month (`nov 2026`) and net worth.
- **⋮ → Salva mese** saves the current snapshot as **this month's** row: today's total,
  plus each line's counted value. If this month is already saved, an in-app confirmation
  asks to overwrite it.
- **Tap a month** → small form: the net worth value can be corrected; delete (with an
  in-app confirmation). The month itself can't be changed.
- The chart (§3.2) uses these rows.

### 3.6 Starting data
- The existing months and today's snapshot lines are imported **once** with an SQL script
  made from the Excel file, kept outside the repo, run by Nico in the Supabase SQL editor.
- From then on, months are added only from the app (§3.5).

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

**`nw_items`** — the snapshot lines (§3.4)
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
| `items` | jsonb | the counted value of each line that month: `{"<item name>": 1234.56, …}`; may be empty for imported months |

The six fixed columns of the Excel history become entries of `items`, so adding or renaming a
line later needs no database change.

## 6. Files

| File | What |
|---|---|
| `apps/networth/index.html` | the page (copied from `apps/lists/index.html`) |
| `apps/networth/networth.css` | card and chart styles |
| `apps/networth/js/app.js` | loads data, draws the four cards |
| `apps/networth/js/db.js` | Supabase reads and writes |
| `apps/networth/js/item-form.js` | the item form (§3.4) |
| `apps/networth/js/month-form.js` | the month form (§3.5) |
| `apps/networth/js/chart.js` | the SVG stacked area chart (§3.2) |
| `apps/networth/js/strings.js` | Italian / English texts |
| `core/js/apps.js` | new `networth` entry in `APPS` |
| `core/css/base.css` | category and up/down colours |
| `supabase/networth.sql` | tables and RLS (§5) |
| `sw.js` | new files in the cache list, `APP_VERSION` raised |

## 7. Acceptance checklist (net worth v1 is done when…)

- [ ] Patrimonio appears in the ☰ menu after Spesa for both Nico and Cri.
- [ ] The total card shows the total and the chart by category; the range pills (**6M** … **Max**) change the months; tapping a month shows its total and each category.
- [ ] The categories' percentages add up to 100%.
- [ ] Lines can be created, edited and deleted; a 50% line adds half its amount, a 0% (info) line is grey and adds nothing, a negative line is subtracted.
- [ ] Changing an amount updates its date (`as_of`, not shown) to today.
- [ ] **Salva mese** saves this month; saving again asks to overwrite; the new month appears in Storico and in the chart.
- [ ] A month can be corrected and deleted.
- [ ] The imported months match the Excel history.
- [ ] A user without `networth` access is blocked by RLS and is not shown the page.
- [ ] No real amount is in the repo (`git grep` of a few real numbers finds nothing).

## 8. Decisions on former open questions

No open questions remain.

- ~~Q1~~ Category names Immobili, Banche, Portafoglio, Previdenza: **yes** (2026-12-16);
  Banche is shown as **Liquidità** (2026-12-29).
- ~~Q2~~ The 50% of the shared account is **permanent**: "counts as" stays a fixed choice
  (100% / 50% / 0%), no free percentage (2026-12-16).
- ~~Q5~~ **Everything** in `asset/` stays out of git: `asset/.gitignore` ignores every file
  except itself (2026-12-16).
- ~~Q3~~ Info lines (e.g. the interest rate) **stay** as info: grey, never added (§3.4) (2026-12-16);
  as a ⓘ next to the line they are about (2026-12-28).
- ~~Q4~~ **No change badges** anywhere: the Excel has none (2026-12-16).
