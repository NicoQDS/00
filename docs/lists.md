# 00 · Liste — Shared Lists (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: in development on branch `lists` · Last updated: 2026-12-26 · App id: `lists` · Folder: `apps/lists/`

## 1. Purpose

The shared **shopping list** (Lista della spesa) for **Cri** and **Nico**, in the ☰ menu
after the calendar, named **Spesa**.

## 2. Who can use it

- Both **Nico** and **Cri** (`app_access` rows with app `lists`, see `../SPEC.md` §2).
- Both can see and edit everything.

## 3. Features (v1)

### 3.1 Page layout
- The list is opened from the **☰ menu**, at the same level as the calendar, with the
  `bi-list-check` icon:
  ```
  CALENDARIO
  SPESA
  ```
- Top bar and bottom bar are the shared ones (`../SPEC.md` §3.8). Top bar: title **Spesa**, a
  **search** button (§3.3). Bottom bar: **☰** first, **Gruppi** (tags icon, §3.4) and
  **+** (new item) next to it,
  the **filter** (cart icon, §3.3) last.
- Same font and sizes as the calendar. Items are a **simple list**: one item per line,
  no cards, no borders. Left of the items of each group, a **group band**: a vertical coloured
  band as tall as all the group's items, with the group's full name in capitals, read from bottom to top (grey *Nessun gruppo* for items without one).
  In a group taller than the screen the name stays in view while scrolling; a group with very few items grows a little so its name fits.

### 3.2 An item (one line)
Left to right: emoji, name, description · quantity · VA · BO.
The borders of the text frame and of the quantity field have the group's colour (grey without a group).

| # | Field | Required | Where it's changed |
|---|---|---|---|
| 1 | Name | **yes** | item menu |
| 2 | Description (less important, small grey text) | no | item menu |
| 3 | Emoji (left of the name; left empty in the form = ⚪) | yes | item menu |
| 4 | Quantity (free text field, "1" by default; emptied → "1") | no | **directly on the list** |
| 5 | VA checkbox — to buy for the Varese house | — | **directly on the list** |
| 6 | BO checkbox — to buy for the Boffalora house | — | **directly on the list** |
| 7 | Group (shown as the group band left of the items, §3.1; text white or dark grey per group) | no | item menu |

- VA checkbox in **dark blue** (`#268EBB`), BO checkbox in **dark green** (`#2EC07A`),
  not the "dark plus" shades, the same for both users.
- Fields 4–6 are not in the create menu: a new item starts with quantity "1" and both boxes unticked.
- A "Quantità" column name sits over the quantity fields, next to "VA" and "BO".

### 3.3 Order and filters
- Items with **both** VA and BO ticked are faded to light grey (no grey background, not struck through).
- Every filter (Tutti, VA, BO): by group name, then by item name inside the same group (items
  without a group last). Items with both ticked stay in their place.
- Each group with at least one item to show has its group band (§3.1); the others have none.
- **VA / BO filter** (cart icon in the bottom bar, its pill is filled while VA or BO is chosen): *Tutti* (all), *VA* (only items with VA **not** ticked),
  *BO* (only items with BO **not** ticked).
- **Search** (search icon in the top bar, with a grey background while on): shows a field above the list; only the
  items whose name or description contains the typed text stay, letter by letter (capitals and accents ignored).
  Works together with the other filters, and offline. ✕ or the icon again closes it and shows everything.
- **Group filter**: tapping a group band shows only that group's items; a small
  "✕ group" chip above the list replaces the group band, shows the active group and clears it.

### 3.4 Menus
- **Item menu** (tap the item's name): name, description, emoji, group. Save, cancel,
  delete (with an in-app confirmation). Same look as the calendar's event form.
  **+** in the bottom bar opens the same menu, empty, to create an item.
- **Groups menu** (tags icon in the bottom bar): list of groups, always in alphabetical order; add, rename,
  change colour, delete (with confirmation). Each change is saved at once (no Save button).
  The group choice in the item menu is alphabetical too. Deleting a group keeps its items, without a group.
  Same look as the calendar's event form.

### 3.5 Starting data
`supabase/lists.sql` adds 11 groups and ~130 items once, into an empty list. Groups and
emojis of the starting items were guessed; fix them in the app.

## 4. Non-goals (v1)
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
- [ ] Ticking VA and BO on an item fades it to light grey (it stays in place, not struck through); unticking one brings it back to normal.
- [ ] Quantity typed on the list is still there after reloading.
- [ ] Tutti / VA / BO filter works; tapping a group band shows only that group; ✕ clears it.
- [ ] Search finds items by name or description ("caffe" finds "Caffè"); closing it shows the whole list again.
- [ ] + creates an item (name required); the item menu edits and deletes it.
- [ ] The groups menu adds, renames, recolours and deletes groups, in alphabetical order; a deleted group's items stay, without group.
- [ ] VA checkboxes dark blue, BO dark green, the same for Nico and Cri.
- [ ] The ☰ menu shows SPESA under CALENDARIO, same level, with the list icon; it opens the shopping list.
