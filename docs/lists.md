# 00 · Liste — Shared Lists (Spec)

> Part of **00**. Shared rules (login, access, phone app, offline screen, language, colours,
> code comments) are in [`../SPEC.md`](../SPEC.md) and are not repeated here.
> Status: in development on branch `lists` · Last updated: 2026-12-30 · App id: `lists` · Folder: `apps/lists/`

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
  **search** button (§3.3), **⋮** menu with **Gruppi** (§3.4). Bottom bar: **☰** first, **A-Z order** (A-Z arrow icon, §3.3) and
  **+** (new item) next to it,
  the **filter** (cart icon, §3.3) last.
- Same font and sizes as the calendar. Items are a **simple list**, one item per line. Each item has a **card**
  laid out like the calendar's day card: where the day card has the date, it has the **group's name**,
  only its first 3 letters, in small letters and centred, to save space (on the group's colour, text white or dark grey per group; empty and light grey without a group), then the item.

### 3.2 An item (one line)
Left to right: card (group | emoji, name, description) · quantity · VA · BO.
A long name goes on a second line and the card grows.
The borders of the card and of the quantity field have the group's colour (grey without a group).

| # | Field | Required | Where it's changed |
|---|---|---|---|
| 1 | Name | **yes** | item menu |
| 2 | Description (less important, small grey text) | no | item menu |
| 3 | Emoji (left of the name; left empty in the form = ⚪) | yes | item menu |
| 4 | Quantity (free text field, "1" by default; emptied → "1") | no | **directly on the list** |
| 5 | VA checkbox — to buy for the Varese house | — | **directly on the list** |
| 6 | BO checkbox — to buy for the Boffalora house | — | **directly on the list** |
| 7 | Group (shown at the left end of the card, §3.1; text white or dark grey per group) | no | item menu |

- VA checkbox in **dark blue** (`#268EBB`), BO checkbox in **dark green** (`#2EC07A`),
  not the "dark plus" shades, the same for both users.
- Fields 4–6 are not in the create menu: a new item starts with quantity "1" and both boxes unticked.
- A "Quantità" column name sits over the quantity fields, next to "VA" and "BO".

### 3.3 Order and filters
- Items with **both** VA and BO ticked are faded to light grey (no grey background, not struck through).
- With every filter: by group name (items without a group last). Inside the same group, first the items with
  **at least one** of VA / BO not ticked, by name, then the items with **both** ticked, by name.
- **A-Z order** (A-Z arrow icon in the bottom bar, its pill is filled while on; off when the page opens): all the
  items in alphabetical order by name, not divided by group (each card keeps its group's name and colour); items with both ticked stay in their place.
  Works together with the filters and the search, and offline. Tapping it again goes back to the order by group.
- **VA / BO filter** (cart icon in the bottom bar, its pill is filled while at least one is ticked): two checkboxes, each at the right of its name, in the VA / BO colours (pressing a line changes only its checkbox, the line is not highlighted), *Cartabbia* (only items with VA **not** ticked)
  and *Boffalora* (only items with BO **not** ticked). None ticked: all the items, ticked and not. Both ticked: the items
  still to buy in at least one of the two houses.
- **Search** (search icon in the top bar, with a grey background while on): shows a field above the list; only the
  items whose name or description contains the typed text stay, letter by letter (capitals and accents ignored).
  Works together with the other filters, and offline. ✕ or the icon again closes it and shows everything.
- **Group filter**: tapping a group's name on a card shows only that group's items; a small
  "✕ group" chip above the list shows the active group and clears it.

### 3.4 Menus
- **Item menu** (tap the item's name): name, description, emoji, group. Save, cancel,
  delete (with an in-app confirmation). Same look as the calendar's event form.
  **+** in the bottom bar opens the same menu, empty, to create an item.
- **Groups menu** (**⋮** in the top bar → **Gruppi**): list of groups, always in alphabetical order; add, rename,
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
- [ ] Ticking VA and BO on an item fades it to light grey (not struck through) and moves it to the bottom of its group; unticking one brings it back to normal, among the items still to buy. In A-Z order it stays in place.
- [ ] Quantity typed on the list is still there after reloading.
- [ ] Cart icon: Cartabbia / Boffalora show only the items not ticked for that house; with none ticked, all the items show; tapping a group's name shows only that group; ✕ clears it.
- [ ] The A-Z icon sorts all the items by name, not divided by group; tapping it again brings the groups back.
- [ ] Search finds items by name or description ("caffe" finds "Caffè"); closing it shows the whole list again.
- [ ] + creates an item (name required); the item menu edits and deletes it.
- [ ] The groups menu adds, renames, recolours and deletes groups, in alphabetical order; a deleted group's items stay, without group.
- [ ] VA checkboxes dark blue, BO dark green, the same for Nico and Cri.
- [ ] The ☰ menu shows SPESA under CALENDARIO, same level, with the list icon; it opens the shopping list.
