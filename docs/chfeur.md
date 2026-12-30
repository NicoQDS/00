# 00 · CHF-EUR (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: **empty page, content to be decided** · Last updated: 2026-12-30 · App id: `chfeur` · Folder: `apps/chfeur/`

## 1. Purpose
To be decided. It is the fourth app in the ☰ menu, after Patrimonio, named **CHF-EUR** in both
languages, icon: the franc sign `icons/franc.svg` (Font Awesome Free).

## 2. Who can use it
Both **Nico** and **Cri** (`app_access` rows with app `chfeur`, see `../SPEC.md` §2).

## 3. Features
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8).
- Top bar: title **CHF-EUR**; right end: **+**, which does nothing for now.
- Bottom bar: only **☰**.
- The page between them is empty.

## 4. Data
No tables yet. Their prefix will be `ce_`.

## 5. Files
- `apps/chfeur/index.html` (no CSS file of its own yet)
- `apps/chfeur/js/app.js` (page logic), `db.js` (database), `strings.js` (IT / EN texts)

## 6. Acceptance checklist
- [ ] CHF-EUR appears in the ☰ menu after Patrimonio, only for people with access.
- [ ] The page shows the title, the + at the top right and only ☰ in the bottom bar.
- [ ] Tapping + does nothing.
