# 00 · Peso — Weight (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **built** · Last updated: 2027-01-01 · App id: `weight` · Folder: `apps/weight/`
>
> **Privacy:** this repo is public. No real weight, goal or height goes in this file, in the
> code or in any commit: they live only in Supabase (behind the login).
> All numbers below are made-up examples.

## 1. Purpose

A **weight tracker** that looks like Patrimonio ([`networth.md`](networth.md)). In the ☰ menu it is in
**Utilities / Strumenti**, after Spesa, named **Peso** (English: *Weight*), icon `bi-speedometer2`.

## 2. Who can use it

Both **Nico** and **Cri** (`app_access` rows with app `weight`, see `../SPEC.md` §2). Each has their own weights,
goal and height. Both can **see** each other's, but change only their own: the database enforces it.

## 3. Features (v1)

### 3.1 Page layout
- Same look as Patrimonio: shared top and bottom bar, white cards, grey text, one column.
- Top bar: title **Peso**; at the right end **+** opens the weight form (§3.5).
- Bottom bar: **☰**, the **clock** (history, §3.5), the **person** (the other person's weight and back, filled while on),
  the **target** (goal and height, §3.6). On the other person's weight there is no + and no target.
- Two cards: current weight with the chart, and the numbers. The chart takes the extra height of a tall screen; on a small one
  the page scrolls.

### 3.2 Current weight
- The newest saved weight in big numbers (`72,4 kg`, the decimal and the unit half as big), in the main colour of who is logged in.
- In the card's top right corner the date of that weight; under the number, whose it is. `– kg` with nothing saved.

### 3.3 Chart
- Six **range pills**, as in Patrimonio: **6M** (default; Patrimonio starts on Max), **1A**, **2A**, **3A**, **5A**, **Max**, counted back from the newest weight.
- One **point** per saved day, at their true distance (smaller points when they are close together). No line between them.
- The **trend**: a smooth curve, the 3rd-degree polynomial closest to the points shown (least squares, like Excel's
  "polynomial trendline, order 3"). Each period has its own. Only from 5 saved days; it doesn't predict the future.
  It's a thin soft curve behind the points, in a colour like the chosen range pill's.
- Kilograms on the left. The axis doesn't start from 0 (the points would look all in a row) and covers at least 2 kg.
- The **goal** is a dashed line with its name.
- Tapping or sliding shows the closest saved day: date and weight. The ← → keys do the same.
- The points and the trend appear from left to right (1 second); not on a phone set to reduce motion.
- Nothing saved: a short text instead of the chart.

### 3.4 The numbers
Three groups of three. A number that can't be worked out is a `–`.
- **Change**: the newest weight minus the one 1 week, 1 month and 1 year before **that day** (not before today). A day without a weight is
  worked out in proportion between the saved days around it (not from the trend). `–` when the saved days don't go that far back.
- **Period** (the one chosen with the pills): lowest, average and highest. The average counts each saved day once.
- **Goal and BMI**: the goal; what's left to it (`−2,4` = 2,4 kg to lose, `+2,4` = to gain); the BMI (weight ÷ height in metres, twice)
  with the World Health Organization's range for adults: below 18,5 underweight, 18,5–24,9 normal, 25–29,9 overweight, from 30 obesity.
- No green or red: whether losing or gaining is good depends on the person.

### 3.5 Weight form and history
- **Inserisci peso**: the date (today; a past day can be chosen, never a future one) and the weight, from 20 to 300 kg, 1 decimal.
  It starts from the weight saved on that date, or the last one before it.
- One weight per day: saving again the same day replaces it. A saved day can be deleted, after asking inside the form.
- **Storico**: the saved days, newest first. Tapping one of yours opens it in the form.

### 3.6 Goal and height
Two optional fields: the goal (20–300 kg) and the height (100–250 cm; `1,78` is read as 178). Emptying a field removes it.

## 4. Non-goals (v1)

Body fat, measurements, calories, more than one weight per day, reminders, data from a smart scale or a health app, backup.

## 5. Data model (Supabase / Postgres)

File `supabase/weight.sql`. RLS on every table: only when `has_app('weight')` is true, each person reads everyone's rows
and writes only their own. It also gives the app to every member. It is run in the Supabase SQL editor **before** the push.

**`wt_entries`** — primary key (`user_id`, `day`)
| Column | Type | Rules |
|---|---|---|
| `user_id` | uuid | filled in by itself |
| `day` | date | the day of the weight |
| `kg` | numeric(4,1) | 20–300 |

**`wt_profiles`** — one row per person
| Column | Type | Rules |
|---|---|---|
| `user_id` | uuid | primary key, filled in by itself |
| `goal_kg` | numeric(4,1) | 20–300, or null |
| `height_cm` | numeric(4,1) | 100–250, or null |

## 6. Files

| File | What |
|---|---|
| `apps/weight/index.html` | the page |
| `apps/weight/weight.css` | what it adds to `apps/networth/networth.css` |
| `apps/weight/js/app.js` | loads data, fills the cards |
| `apps/weight/js/db.js` | Supabase reads and writes |
| `apps/weight/js/entry-form.js` | the weight form (§3.5) |
| `apps/weight/js/goal-form.js` | the goal form (§3.6) |
| `apps/weight/js/history.js` | the list of saved days (§3.5) |
| `apps/weight/js/values.js` | the maths; checked by `tests/weight.test.js` |
| `apps/weight/js/chart.js` | the SVG chart (§3.3) |
| `apps/weight/js/strings.js` | Italian / English texts |
| `supabase/weight.sql` | tables and RLS (§5) |

It also uses `chart.js` and `values.js` of `apps/networth/js/`.

## 7. Acceptance checklist

- [ ] Peso appears in the ☰ menu after Spesa for both Nico and Cri.
- [ ] Saving a weight updates the big number, the chart and the numbers; saving again the same day replaces it.
- [ ] The pills change the chart and the lowest / average / highest.
- [ ] The goal appears in the chart; the BMI appears once the height is set.
- [ ] Nico and Cri see each other's weight and change only their own.
- [ ] A user without `weight` access is blocked by RLS and is not shown the page.
