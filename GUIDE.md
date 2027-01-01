# 00 — User Guide

This guide explains, step by step, everything needed to set up, run, publish and use **00**.
It assumes no programming experience.

**00** is one web app that contains several functionalities ("apps"). It opens on the
**Calendario** (calendar); the ☰ menu moves between apps (calendar, **Liste**). What 00 does in general is in
[`SPEC.md`](SPEC.md); each app has its own spec in `docs/` (calendar: [`docs/calendar.md`](docs/calendar.md),
Liste: [`docs/lists.md`](docs/lists.md)).

> Some steps refer to files (`supabase/00-core.sql`, `core/js/config.js`, `sw.js`, ...) that are
> created when the app is built. This guide is kept up to date with the code.

---

## Part 1 — What you need

### Accounts (all free)

| Account | Why | Where |
|---|---|---|
| **GitHub** | Stores the code and hosts the website (GitHub Pages). You already have one (`NicoQDS`). | github.com |
| **Supabase** | Stores the data of all the apps and handles the logins. | supabase.com (you can sign up with your GitHub account) |

### Programs on your computer

| Program | Why | Status on your PC |
|---|---|---|
| **git** | Saves versions of the code and sends them to GitHub | ✅ installed (2.43) |
| **Python 3** | Only used to run a tiny local web server for testing (`python3 -m http.server`) | ✅ installed (3.12) |
| **A web browser** (Chrome or Firefox) | To open and test the app | ✅ |
| **A text editor** | To read and change the code. Recommended: **VS Code** (free, code.visualstudio.com) | optional, install if you like |

### Libraries — nothing to install

The app uses no `npm`, no build tools and no packages on your computer.
These libraries are downloaded **by the browser** from the jsDelivr CDN, at a fixed version written in each page's HTML (`index.html`, `apps/<id>/index.html`) and in the list of saved files in `sw.js`:

| Library | What it does in the app |
|---|---|
| **Bootstrap 5.3** | Look and layout: buttons, forms, the panel that slides up, pop-ups, messages, the loading circle |
| **Bootstrap Icons** | The small icons (search, settings, add, today) |
| **Montserrat** (Fontsource) | The font used for all text |
| **supabase-js v2** | Login and reading/saving data in Supabase |
| **SortableJS** | Calendar only: dragging events from one day to another with your finger |

The exact versions in use:

| Library | Version |
|---|---|
| Bootstrap | 5.3.9 |
| Bootstrap Icons | 1.13.2 |
| Montserrat (`@fontsource-variable/montserrat`) | 5.2.8 |
| supabase-js | 2.119.0 |
| SortableJS | 1.15.7 (calendar only, added with the calendar) |

To update a library later: change its version number **everywhere it appears** (search the project for the old number: the HTML pages and `sw.js`), test the app, then increase `APP_VERSION` (see Part 5).
For Bootstrap Icons, also update the font file address in `sw.js` (it ends with `?` and a code: copy it from the `bootstrap-icons.min.css` file of the new version).

---

## Part 2 — Set up Supabase (once)

### 2.1 Create the project
1. Go to supabase.com → **New project**.
2. Name: e.g. `00` (one project holds the data of **all** the apps of 00). Choose a strong **database password** and save it somewhere safe (you rarely need it).
3. Region: choose one in Europe (e.g. Frankfurt).
4. Wait a minute while the project is created.

### 2.2 Create the database tables
Run the SQL files **in this order** (first the shared one, then one per app):
1. In the left menu open **SQL Editor** → **New query**.
2. Open `supabase/00-core.sql` from this project, copy **all** of it, paste it into the editor and click **Run**. You should see "Success. No rows returned". This creates the list of people (`members`), the list of who can use which app (`app_access`) and the security helpers.
3. **New query** again, with `supabase/calendar.sql`: copy, paste, **Run**. This creates the calendar tables (`cal_...`), their security rules, the backup/restore function and the 4 starting places.
4. **New query** again, with `supabase/lists.sql`: copy, paste, **Run**. This creates the Liste tables (`list_groups`, `list_items`), their security rules, and the 11 starting groups and ~130 starting items of the shopping list.
5. **New query** again, with `supabase/chfeur.sql`: copy, paste, **Run**. This creates CHF-EUR's tables (`ce_providers`, with the 3 starting conversion providers, `ce_conversions`, empty, and `ce_signal`, the signal's limits).
6. **New query** again, with `supabase/weight.sql`: copy, paste, **Run**. This creates Peso's tables (`wt_entries` and `wt_profiles`, empty) and gives the app to everyone in `members` (if the accounts of step 2.4 don't exist yet, run it again after step 2.5).
7. Check: in the left menu open **Table Editor**. You should see `members`, `app_access`, `cal_places` (with 4 rows), `cal_days`, `cal_events`, `list_groups` (11 rows), `list_items`, `ce_providers` (3 rows), `ce_conversions`, `ce_signal` (1 row), `wt_entries` and `wt_profiles`.

Good to know:
- If Supabase shows a warning about **"destructive operations"**, click **Run query**. It's caused by lines that replace an older copy of a security rule; they never delete data.
- All the files are safe to run again: running them a second time doesn't fail and doesn't delete anything (the starting items of Liste are added only into an empty list).

### 2.3 Turn off public sign-up
So that nobody else can create an account:
1. **Authentication** → **Sign In / Providers** (on some versions: **Providers → Email**).
2. Switch off **"Allow new users to sign up"**. Keep **Email** login enabled.

### 2.4 Create the two accounts
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter Nico's email and a password, and tick **"Auto Confirm User"**. Click **Create user**.
3. Repeat for Cri.
4. In the users list, click each user and copy their **User UID** (a long code like `3f2a9c1e-...`).

### 2.5 Allow the two accounts to use 00, the calendar and Liste
Creating the accounts is not enough: the database only lets in people listed in `members`,
and each app only shows its data to people listed for it in `app_access`.
1. **SQL Editor** → **New query**, paste this, and replace the two codes with the User UIDs from step 2.4:
   ```sql
   -- who can use 00 at all
   insert into members (user_id, name) values
     ('PASTE-NICO-USER-UID-HERE', 'Nico'),
     ('PASTE-CRI-USER-UID-HERE',  'Cri');

   -- who can use the calendar and Liste (both of you)
   insert into app_access (user_id, app) values
     ('PASTE-NICO-USER-UID-HERE', 'calendar'),
     ('PASTE-CRI-USER-UID-HERE',  'calendar'),
     ('PASTE-NICO-USER-UID-HERE', 'lists'),
     ('PASTE-CRI-USER-UID-HERE',  'lists');
   ```
2. Click **Run**.

### 2.6 Give or remove access to an app (later)
Every app has a short id (the calendar is `calendar`, Liste is `lists`, CHF-EUR is `chfeur`, Peso is `weight`; each app's id is in `SPEC.md` §1).
- **Give** someone an app: `insert into app_access (user_id, app) values ('THEIR-USER-UID', 'app-id');`
- **Remove** it: `delete from app_access where user_id = 'THEIR-USER-UID' and app = 'app-id';`
- To see who has what: `select m.name, a.app from app_access a join members m using (user_id);`

The change works the next time that person opens 00.

### 2.7 Connect 00 to Supabase
1. **Project Settings** → **API** (on newer versions: **API Keys** / **Data API**).
2. Copy the **Project URL** and the **anon public** key (on newer versions it may be called **publishable key**).
3. Open `core/js/config.js` and paste them where the comments say.
   This key is safe to put in public code: the security rules in the database decide what it can do.

### 2.8 Set 00's address (needed for password reset)
1. **Authentication** → **URL Configuration**.
2. **Site URL**: `https://nicoqds.github.io/00/` (the GitHub Pages address, see Part 4).
3. **Redirect URLs**: add the same address, and also `http://localhost:8000/` for local testing.

---

## Part 3 — Run the app on your computer (for testing)

The app must be opened through a small web server (opening `index.html` by double-clicking does not work, because browsers block some features for files opened that way).

1. Open a terminal in the project folder:
   ```bash
   cd ~/00/00-prj/01-coding/00
   ```
2. Start the server:
   ```bash
   python3 -m http.server 8000
   ```
3. Open **http://localhost:8000** in the browser.
4. To see it like on a phone: press **F12** → click the phone icon (device toolbar) → pick a phone size.
5. To stop the server: go back to the terminal and press **Ctrl + C**.

---

## Part 4 — Publish the app online (GitHub Pages)

1. Make sure the repository is **public** (free GitHub Pages needs that). Check that no personal files are in it: the Excel file is excluded by `asset/.gitignore`.
2. On github.com open the repository `NicoQDS/00` → **Settings** → **Pages**.
3. **Source**: "Deploy from a branch". **Branch**: `main`, folder `/ (root)`. Click **Save**.
4. After 1–2 minutes the app is online at **https://nicoqds.github.io/00/**.
5. Every time you push to `main`, the site updates automatically within a couple of minutes.

---

## Part 5 — Publish a new version (after changing the code)

1. Test the change locally (Part 3).
2. Open `sw.js` and increase `APP_VERSION` (e.g. `"1.0.0"` → `"1.0.1"`).
   **Don't skip this**: it's what makes the phones download the new version.
3. Save, commit and push:
   ```bash
   git add -A
   git commit -m "Describe what you changed"
   git push
   ```
4. On the phones, the message *"New version"* appears. Tap its round arrow (reload).

---

## Part 6 — Install the app on the phone

- **iPhone (Safari):** open https://nicoqds.github.io/00/ → tap **Share** (square with arrow) → **Add to Home Screen** → **Add**.
- **Android (Chrome):** open the address → menu **⋮** → **Install app** (or **Add to Home screen**).

The app then opens full-screen from its icon, like a normal app.

---

## Part 7 — Using 00, the calendar and Liste

00 opens on the **calendar**. The **☰** button (bottom left, on every page) opens the menu: the apps you can use, **Language** and **Logout**.

| To… | Do this |
|---|---|
| Go back to today | Tap **Today** |
| Set where you sleep | Tap the day → choose the **place** (or "none" to clear it) |
| See how many vacation days you've had this year | Look at **🏖** in the top bar: it counts the days of the current year whose place is **🏖** (or any place set to count as vacation) |
| Add an event | Tap the day → **+ Add event** → fill in time, emoji, title, owner (Nico / Cri / Both) → **Save** |
| Make an event last several days | In the event form switch on **"Lasts several days"** and choose the **end date** |
| Add a birthday or anniversary | In the event form switch on **"Repeats every year"**. It then appears on that date every year. Changing, moving or deleting it changes **every year** |
| Move an event | Either open it and change the **date**, or **press and hold** it, drag it onto another day and let go. Tap **Undo** if it went to the wrong day |
| Edit or delete an event | Tap the event |
| Find an event | Tap 🔍 and type part of the title |
| Change places / colours of places | ⚙️ **Settings → Places** |
| Go to another app of 00 | **☰** → tap the app |
| Change language (all apps) | **☰** → **Language** |
| Log out | **☰** → **Logout** |

Event colours: **green = Nico**, **light blue = Cri**, **grey = both** (like the date).
Yellow rows are holidays; green rows are weekends. Each Monday shows the week number.

### Using Liste (shared lists)

Open it from **☰ → LISTE → SPESA**. (TO DO and REGALI are coming later.)
Each line is one item: **VA** (Varese) · **BO** (Boffalora) checkboxes · emoji, name and description · quantity · group.

| To… | Do this |
|---|---|
| Mark that an item must be bought for a house | Leave its **VA** / **BO** box unticked. Tick it when bought (or when not needed). Ticking **both** makes the item light grey and moves it to the bottom of its group (in A-Z order it stays in its place); unticking one brings it back up |
| Change the quantity | Tap the quantity field, type (e.g. `2 kg`), then tap elsewhere. Emptying it puts back `1` |
| See only what is still to buy in one house | Tap the **cart** icon (bottom right) → **Cartabbia** (VA) or **Boffalora** (BO): only the items with that box **unticked**. Untick it in the menu to see everything again. With both ticked you see what is still to buy in at least one house |
| See all items from A to Z, not divided by group | Tap the **A-Z arrow** icon in the bottom bar (next to ☰). Tap it again to go back to the groups |
| Find an item | Tap the **search** icon in the top bar and type part of its name or description. Tap **✕** (or the icon again) to see all again |
| See only one group (e.g. Frutta) | Tap the group's name, at the left end of any of its items' cards. Tap **✕ group** at the top to see all again |
| Add an item | Tap **+** in the bottom bar → name (required), emoji (one only; left empty = ⚪), description, group → **Save** |
| Change or delete an item | Tap its name |
| Add, rename, recolour or delete groups | Tap **⋮** in the top bar → **Gruppi**. Every change is saved at once. Deleting a group keeps its items, without a group. Groups are always in alphabetical order |

Everything is shared: Cri and Nico see and change the same list. Without a connection the
fields are greyed out (nothing can be changed offline).

### Using CHF-EUR

| To… | Do this |
|---|---|
| Know if it's a good moment to change francs into euros | Look at the circle after the rate: 0% = the lowest rate of the last year, 100% = the highest. **Green** = above 75%, **yellow** = from 50%, **grey** = below |
| See the signal from the other pages | Open **☰**: the circle is after CHF-EUR when it's yellow or green. When it's green, Cri also gets a message each time she opens the app |
| Change those two limits | Tap the **sliders** in the bottom bar → type them → **Save**. They change for both of you |
| Switch the rate between euros and francs, also in the chart and in the rates of your conversions | Tap **⇄** in the bottom bar |
| See how many euros you get for an amount in francs | Type it in the **CHF** field of the second card: each line already has its fee taken off |
| Change a fee or a name, add or delete a provider | Tap the **labels** icon in the bottom bar. Fees are in basis points (40 bp = 0,40%). Every change is saved at once, for both of you |
| Write down a conversion you did | Tap **+** in the top bar → CHF, EUR, date, provider, fee → **Save**. It appears in the third card, and as a vertical line in the chart on its date, for both of you |
| Change or delete a conversion | Tap its line in the third card |

### Using Peso (weight)

| To… | Do this |
|---|---|
| Write down your weight | Tap **+** in the top bar → type it (e.g. `72,4`) → **Save**. For a past day, change the date first. One weight per day: saving again replaces it |
| Set your goal or your height | Tap the **target** in the bottom bar. The goal becomes a dashed line in the chart; the height is only used for the BMI. An empty field is not used |
| Change the period | Tap **6M** … **Max**: it changes the chart and the lowest / average / highest |
| See where your weight is going | Look at the curve in the chart: it's the trend of the chosen period (from 5 saved days). Each point is a saved day |
| Read a day's weight | Tap the chart, or slide a finger along it |
| Correct or delete a weight | Tap the **clock** → the day → change it and **Save**, or **Delete** |
| See the other person's weight | Tap the **person** in the bottom bar; tap again to go back. You can only look at it |

### Forgotten password
1. On the login screen tap **Forgot password?** and enter your email.
2. Open the email from Supabase and tap the link. The app opens and asks for a new password.
3. If no email arrives within a few minutes (the free email service is limited), reset it from the dashboard instead: Supabase → **Authentication → Users** → click the user → **Send password recovery**, or delete and re-create the user (then update `members` and `app_access` as in step 2.5 with the new User UID).

---

## Part 8 — Backups

The free Supabase plan **does not back up your data**. Do it yourself, about once a month (the calendar reminds you after 30 days). Each app backs up its own data; below is the calendar. (Liste has no backup function.)

- **Make a backup:** ⚙️ **Settings → Download backup**. A file `calendario-backup-YYYY-MM-DD.json` is saved on the phone. Keep a copy somewhere safe too (e.g. email it to yourself or put it on Google Drive).
- **Restore a backup:** ⚙️ **Settings → Restore from backup** → choose the file → check the summary → confirm.
  ⚠️ This **replaces everything** in the calendar with the content of the file. Before restoring, the app automatically downloads a backup of the current data, just in case.

---

## Part 9 — Changing colours

- **All colours of 00** (calendar owners, holiday, weekend, today, ...): open `core/css/base.css`. At the very top there is a block of lines, grouped by app, like:
  ```css
  --color-2-nico: #00EB7BAB;
  ```
  Change the colour code on that one line and the colour changes everywhere in 00. (00 has no dark mode, so there is only this one block.)
  To pick colour codes, search "color picker" on Google.
- **Place colours:** in the app, ⚙️ **Settings → Places**.
- **Liste group colours:** in the app, **⋮** in the top bar → **Gruppi**. (The VA / BO checkbox colours are `--color-va` / `--color-bo` in `core/css/base.css`.)

After changing the code, publish it as in Part 5.

---

## Part 10 — Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| The turning circle and **"No connection"** | The phone is offline. The app will load by itself when the connection returns. |
| The circle turns forever, but the phone is online | The Supabase project may be **paused** (free projects pause after ~1 week of no use). Log in to supabase.com, open the project and click **Restore / Resume**. |
| "Invalid login credentials" | Wrong email or password. Use **Forgot password?** |
| You can log in but see no data / get permission errors | Your user is missing from `members` or from `app_access` for that app. Redo step 2.5 / 2.6. |
| An app is missing from the ☰ menu | You have no `app_access` row for it. See step 2.6. |
| The phone shows an old version | `APP_VERSION` was not increased in `sw.js`. Increase it and push again. Or close the app completely and reopen it. |
| Password reset link opens a wrong page | Check **Site URL** and **Redirect URLs** (step 2.8). |
| The local test page is blank | Make sure you opened `http://localhost:8000` (not the file directly) and that the server from Part 3 is running. |
