# 00 · Liste — Shared Lists (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: in development on branch `lists` · Last updated: 2026-12-09 · App id: `lists` · Folder: `apps/lists/`

## 1. Purpose

A few shared lists for **Cri** and **Nico**, in the ☰ menu after the calendar:

- **Lista della spesa** (shopping list) — the real one, described below.
- **To do list** — placeholder, empty for now.
- **Lista dei regali** (gift list) — placeholder, empty for now.

## 2. Who can use it

- Both **Nico** and **Cri** (`app_access` rows with app `lists`, see `../SPEC.md` §2).
- Both can see and edit everything.

## 3. Features (v1)

### 3.1 Page layout
- Each list is opened from the **☰ menu**, where Liste is a heading with its lists
  indented under it:
  ```
  CALENDARIO
  LISTE
      SPESA
      TO DO
      REGALI
  ```
  Tapping SPESA opens the shopping list. To do and Regali only show "Coming soon".
- The top bar looks like the calendar's: ☰, the open list's name as title (**SPESA**), a
  **+** button (new item) and a **⋮** menu with **Gruppi** (§3.4).
- Same font and sizes as the calendar. Items are a **simple list**: one item per line,
  no cards, no borders.

### 3.2 An item (one line)
| # | Field | Required | Where it's changed |
|---|---|---|---|
| 1 | Name | **yes** | item menu |
| 2 | Description (less important, small grey text) | no | item menu |
| 3 | Emoji (left of the name; left empty in the form = ⚪) | yes | item menu |
| 4 | Quantity (free text field, "1" by default; emptied → "1") | no | **directly on the list** |
| 5 | VA checkbox — to buy for the Varese house | — | **directly on the list** |
| 6 | BO checkbox — to buy for the Boffalora house | — | **directly on the list** |
| 7 | Group badge (coloured rectangle, rounded corners; first 4 letters of the name, in capitals, white or dark grey per group) | no | item menu |

- VA checkbox in **dark blue** (`#268EBB`), BO checkbox in **dark green** (`#2EC07A`),
  not the "dark plus" shades, the same for both users.
- Fields 4–6 are not in the create menu: a new item starts with quantity "1" and both boxes unticked.
- A "Quantità" column name sits over the quantity fields, next to "VA" and "BO".

### 3.3 Order and filters
- **On top**: items where at least one of VA / BO is not ticked.
- **At the bottom**: items with **both** ticked, greyed out and struck through.
- Inside each part: alphabetical by name.
- **VA / BO filter** at the top of the list: *Tutti* (all), *VA* (only items with VA **not** ticked),
  *BO* (only items with BO **not** ticked).
- **Group filter**: tapping an item's group badge shows only that group's items; a small
  "✕ group" chip next to the VA / BO filter shows the active group and clears it.

### 3.4 Menus
- **Item menu** (tap the item's name): name, description, emoji, group. Save, cancel,
  delete (with an in-app confirmation). Same look as the calendar's event form.
  **+** in the top bar opens the same menu, empty, to create an item.
- **Groups menu** (⋮ → Gruppi): list of groups, always in alphabetical order; add, rename,
  change colour, delete (with confirmation). Each change is saved at once (no Save button).
  The group choice in the item menu is alphabetical too. Deleting a group keeps its items, without a group.
  Same look as the calendar's event form.

### 3.5 Starting data
`supabase/lists.sql` adds 11 groups and ~130 items once, into an empty list. Groups and
emojis of the starting items were guessed; fix them in the app.

## 4. Non-goals (v1)
- Content of the To do and gift lists.
- A "untick everything" button, drag-and-drop ordering, moving groups up / down, editing offline.
- A backup function (as the calendar has).

## 5. Data
In `supabase/lists.sql`:
- `list_groups` — id, name (unique), color (`#RRGGBB`), text_dark (badge text: false = white, true = dark grey), sort (not used: groups are alphabetical).
- `list_items` — id, name, description, emoji (required), quantity, va, bo, group_id
  (→ `list_groups`, cleared when the group is deleted), updated_at.
- RLS: everything only with `has_app('lists')`.

## 6. Files
- `apps/lists/index.html`, `apps/lists/lists.css`
- `apps/lists/js/app.js` (page logic), `db.js` (database), `item-form.js` (item menu),
  `groups-form.js` (groups menu), `strings.js` (IT / EN texts)
- Colours (top of `core/css/base.css`, "Liste" group): `--color-va` (VA, `#268EBB`),
  `--color-bo` (BO, `#2EC07A`); `--color-text-on-dark-badge` (white) / `--color-text-on-badge` (dark grey)
  for the badge text. Group colours are data, in `list_groups`.

## 7. Acceptance checklist
- [ ] Liste appears in the ☰ menu after Calendario, for Nico and Cri.
- [ ] The starting items appear, with groups and emojis.
- [ ] Ticking VA and BO on an item moves it to the bottom, greyed and struck through; unticking one moves it back up.
- [ ] Quantity typed on the list is still there after reloading.
- [ ] Tutti / VA / BO filter works; tapping a group badge shows only that group; ✕ clears it.
- [ ] + creates an item (name required); the item menu edits and deletes it.
- [ ] The groups menu adds, renames, recolours and deletes groups, in alphabetical order; a deleted group's items stay, without group.
- [ ] VA checkboxes dark blue, BO dark green, the same for Nico and Cri.
- [ ] The ☰ menu shows LISTE with SPESA, TO DO, REGALI under it; each opens its list; To do and Regali show "Coming soon".
