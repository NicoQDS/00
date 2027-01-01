# 00 · CHF-EUR (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **three cards built, the rest to be decided** · Last updated: 2027-01-01 · App id: `chfeur` · Folder: `apps/chfeur/`

## 1. Purpose
Shows what the Swiss franc and the euro are worth against each other, today and over time.
More content to be decided. It is the fourth app in the ☰ menu, after Patrimonio, named **CHF-EUR** in both
languages, icon: the franc sign `icons/franc.svg` (Font Awesome Free).

## 2. Who can use it
Both **Nico** and **Cri** (`app_access` rows with app `chfeur`, see `../SPEC.md` §2).

## 3. Features

### 3.1 Page layout
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8).
- Top bar: title **CHF-EUR**; right end: **+**, which adds a conversion done (§3.4).
- Bottom bar: **☰**, **⇄**, which changes the currency of the rate (§3.2), and the **labels icon**, which opens the
  providers and their fees (§3.3), and the **sliders**, which open the signal's limits (§3.5).
- Between them, the cards, with the same look as Patrimonio's (`networth.md` §3.1). For now three.

### 3.2 Exchange rate card (2027-01-01)
- At the top, the newest rate, 4 decimals, in the main colour of who is logged in: **1 CHF** in euros (`€ 1,0753`) or
  **1 EUR** in francs (`CHF 0,9300`). When the page opens, **Nico** sees the euros, **Cri** the francs (by who is logged
  in, not by the colours chosen in the menu). **⇄** in the bottom bar changes it; the choice isn't saved. Without rates
  ⇄ is hidden. The names "1 CHF" and "1 EUR" are read only by screen readers.
- At its right, the **signal**, a coloured circle (§3.5).
- Six **range pills**, as in Patrimonio: **6M**, **1A** (chosen at first), **2A**, **3A**, **5A**, **Max** (since 1999).
- **Chart**: one line, the same value as the rate at the top: **1 CHF in euros** or **1 EUR in francs**. The left axis doesn't start from 0, or the line would look flat.
  It is 180 pixels tall, 75% of Patrimonio's.
- Each day with a conversion done (§3.4) has a thin **vertical line** (0,5 pixels), from the bottom up to the rate's
  line. One after the newest rate is drawn on the newest.
- Touching the chart or sliding a finger on it shows a thin line, a dot and a small box: date, 1 CHF, 1 EUR (the one in the chart first).
- The line appears from left to right (1 second). Not on a phone set to reduce motion.
- **Source**: the European Central Bank's reference rate, one per working day (around 16:00), read online each time the
  page opens (series `EXR.D.CHF.EUR.SP00.A`). It isn't the rate a bank or card applies. If the ECB
  doesn't answer, the card says **Cambio non raggiungibile**.

### 3.3 Conversion card (2027-01-01)
- A field with an amount in **CHF**, **10.000** each time the page opens (the amount isn't saved).
- Under it, one line per **provider**: name, the **euros** you get, updated while typing
  (`CHF × newest rate × (1 − fee)`), not bold the **difference** in euros from the plain rate (= Cash), e.g. `−43,43`,
  nothing for a provider without a fee, and the fee. Always from francs to euros: ⇄ doesn't change this card.
- All its texts are as big as the lines of the third card (§3.4), and its columns are at the same place as there: names
  over dates, euros over amounts, differences over rates, fees over fees. The free space is split evenly.
- Fees are in **basis points** (1 bp = 0,01%). At first: **Cash** 0 (= the rate itself), **IBANI** 40, **Corner** 95.
- The **labels icon** in the bottom bar opens a window to rename, add and delete providers and change their fee. Every change is saved at once;
  deleting asks first. The list is **shared** by Nico and Cri. It works like the groups window of Liste.
- Without a rate the card is hidden. Until `supabase/chfeur.sql` has been run, the three starting providers are shown
  without the labels icon.

### 3.4 Conversions card (2027-01-01)
- Above the card, its title: **Storico** (English: **History**).
- The conversions really done, one line each, newest first: **date**, **EUR** with **CHF** under it in the same column,
  **rate**, 4 decimals, worked out and not saved, **fee** in basis points with an **ⓘ** that shows the provider's name
  when tapped. The list is **shared** by Nico and Cri.
- The rate follows the one of the first card (§3.2): `EUR / CHF` in euros, `CHF / EUR` in francs. **⇄** changes it.
- **+** in the top bar opens the form: amount in CHF, amount in EUR, date (today at first, no future days), provider
  (drop-down with the providers of §3.3) and fee. Choosing a provider writes its fee, which can be changed. A new
  conversion starts with the provider of the newest one.
- Tapping a line opens it in the same form, to change or delete it (deleting asks first).
- The provider's name and fee are saved with the conversion: changing the provider later doesn't change old lines.
- Until `supabase/chfeur.sql` has been run, the card, its title and the + are hidden.

### 3.5 Signal (2027-01-01)
- The circle after the rate says if it's a good moment to change francs into euros: where the newest rate (euros for
  1 CHF) is between the lowest (0%) and the highest (100%) of the last 12 months. **Grey** below the yellow limit,
  **yellow** from it to the green limit, **green** above that. The same for both people; ⇄ doesn't change it.
- The limits are **50%** and **75%** at first. The **sliders** in the bottom bar open a window to change them, with today's
  percentage. From 0 to 100, yellow not above green. One pair, **shared** by Nico and Cri.
- The circle is also in the **☰ menu** of every page, after the name CHF-EUR, only when it's yellow or green.
- **Cri** gets a message in the **calendar** each time she opens the app and the signal is green: it looks like "New
  version" (a low white pill at the top of the screen), stays until closed and its button opens CHF-EUR. Coming back to the open app after 5 minutes or
  more counts as opening it; moving from another page of 00 doesn't. It follows who is logged in, not the menu's colours.
- Outside this page only the last 13 months of rates are read. If they can't be read: no circle, no message, no error.
- Without rates there's no circle and no sliders. Until `supabase/chfeur.sql` has been run, the starting limits are used
  and the sliders are hidden.

## 4. Data
The rates are read online and not saved. Tables (`supabase/chfeur.sql`, prefix `ce_`):

**`ce_providers`** — who converts, one shared list: `id`, `name` (unique, 1–50 characters), `fee_bp` (basis points, 0–10000).
Everyone with `chfeur` access can read and change it.

**`ce_conversions`** — the conversions done, one shared list: `id`, `day`, `chf`, `eur` (both above 0), `fee_bp`, `provider`
(the name, 1–50 characters). Same access.

**`ce_signal`** — the signal's limits, only one row: `id` (always 1), `yellow_from`, `green_above` (percent, 0–100).
Everyone with `chfeur` access can read and change it, not add or delete.

## 5. Files
- `apps/chfeur/index.html`
- `apps/chfeur/chfeur.css` (only what differs from Patrimonio: the page also loads `apps/networth/networth.css`)
- `apps/chfeur/js/app.js` (page logic), `db.js` (database), `rates.js` (rates from the ECB), `chart.js` (the chart,
  with the small drawing functions of `apps/networth/js/chart.js`), `convert.js` (the Conversion card),
  `columns.js` (the same columns in the second and third card),
  `providers-form.js` (the providers window), `conversions.js` (the Conversions card), `conversion-form.js` (its form),
  `signal.js` (the signal and its limits), `menu-signal.js` (the signal in the ☰ menu and Cri's message),
  `strings.js` (IT / EN texts)
- `supabase/chfeur.sql` (the tables, their security rules, the starting providers)
- `tests/chfeur.test.js` (checks of `rates.js`)

## 6. Acceptance checklist
- [ ] CHF-EUR appears in the ☰ menu after Patrimonio, only for people with access.
- [ ] The page shows the title, the + at the top right and ☰, ⇄, the labels icon and the sliders in the bottom bar.
- [ ] + adds a conversion; it appears in the third card, also for the other person.
- [ ] Tapping a line of the third card changes or deletes it.
- [ ] The first card shows one rate, 1 CHF in euros or 1 EUR in francs, with the circle at its right.
- [ ] Nico opens it with the rate in euros and the chart of 1 CHF in euros; Cri with the rate in francs and the chart of 1 EUR in francs.
- [ ] The circle after the rate is grey, yellow or green by the newest rate and the limits; ⇄ doesn't change it.
- [ ] The ☰ menu of every page shows the circle after CHF-EUR when yellow or green, nothing when grey.
- [ ] With the signal green, Cri sees the message in the calendar when she opens the app; Nico doesn't.
- [ ] The sliders change the limits, also for the other person.
- [ ] ⇄ changes the rate, the chart and the rates of the third card.
- [ ] Adding, moving or deleting a conversion also moves its vertical line in the chart.
- [ ] The pills change the chart's period; touching the chart shows that day's rate.
- [ ] When the ECB can't be reached, the card says so and the rest of the page works.
- [ ] The Conversion card starts from 10.000 CHF and updates the euros of each provider while typing.
- [ ] The labels window renames, adds and deletes providers and changes fees; the other person sees the changes.
