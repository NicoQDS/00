# 00 · CHF-EUR (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **first card built, the rest to be decided** · Last updated: 2027-01-01 · App id: `chfeur` · Folder: `apps/chfeur/`

## 1. Purpose
Shows what the Swiss franc and the euro are worth against each other, today and over time.
More content to be decided. It is the fourth app in the ☰ menu, after Patrimonio, named **CHF-EUR** in both
languages, icon: the franc sign `icons/franc.svg` (Font Awesome Free).

## 2. Who can use it
Both **Nico** and **Cri** (`app_access` rows with app `chfeur`, see `../SPEC.md` §2).

## 3. Features

### 3.1 Page layout
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8).
- Top bar: title **CHF-EUR**; right end: **+**, which does nothing for now.
- Bottom bar: **☰** and **⇄**, which swaps the big currency and the small one (§3.2).
- Between them, the cards, with the same look as Patrimonio's (`networth.md` §3.1). For now only one.

### 3.2 Exchange rate card (2027-01-01)
- At the top, side by side: **1 CHF** in euros (`€ 1,0753`) and **1 EUR** in francs (`CHF 0,9300`), 4 decimals, in
  the main colour of who is logged in. One is **big** and comes first, the other is small. When the page opens, **Nico**
  has the euros big, **Cri** the francs (by who is logged in, not by the colours chosen in the menu). **⇄** in the
  bottom bar swaps them; the choice isn't saved. Without rates ⇄ is hidden. The names "1 CHF" and "1 EUR" are read only by screen readers.
- In the top right corner, a tiny grey **badge** with the date of the rate.
- Six **range pills**, as in Patrimonio: **6M**, **1A** (chosen at first), **2A**, **3A**, **5A**, **Max** (since 1999).
- **Chart**: one line, the same value as the big one: **1 CHF in euros** or **1 EUR in francs**. The left axis doesn't start from 0, or the line would look flat.
- Touching the chart or sliding a finger on it shows a thin line, a dot and a small box: date, 1 CHF, 1 EUR (the big one first).
- The line appears from left to right (1 second). Not on a phone set to reduce motion.
- **Source**: the European Central Bank's reference rate, one per working day (around 16:00), read online each time the
  page opens (series `EXR.D.CHF.EUR.SP00.A`). It isn't the rate a bank or card applies. If the ECB
  doesn't answer, the card says **Cambio non raggiungibile**.

## 4. Data
No tables yet: the rates are read online and not saved. Their prefix will be `ce_`.

## 5. Files
- `apps/chfeur/index.html`
- `apps/chfeur/chfeur.css` (only what differs from Patrimonio: the page also loads `apps/networth/networth.css`)
- `apps/chfeur/js/app.js` (page logic), `db.js` (database), `rates.js` (rates from the ECB), `chart.js` (the chart,
  with the small drawing functions of `apps/networth/js/chart.js`), `strings.js` (IT / EN texts)
- `tests/chfeur.test.js` (checks of `rates.js`)

## 6. Acceptance checklist
- [ ] CHF-EUR appears in the ☰ menu after Patrimonio, only for people with access.
- [ ] The page shows the title, the + at the top right and ☰ and ⇄ in the bottom bar.
- [ ] Tapping + does nothing.
- [ ] The card shows 1 CHF in euros, 1 EUR in francs and the date of the rate.
- [ ] Nico opens it with the euros big and the chart of 1 CHF in euros; Cri with the francs big and the chart of 1 EUR in francs.
- [ ] ⇄ swaps the two values and the chart.
- [ ] The pills change the chart's period; touching the chart shows that day's rate.
- [ ] When the ECB can't be reached, the card says so and the rest of the page works.
