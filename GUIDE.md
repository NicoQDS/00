# Cri & Nico Calendar — User Guide

This guide explains, step by step, everything needed to set up, run, publish and use the app.
It assumes no programming experience. What the app does is described in [`SPEC.md`](SPEC.md).

> Some steps refer to files (`supabase/schema.sql`, `js/config.js`, `sw.js`, ...) that are
> created when the app is built. This guide is kept up to date with the code.

---

## Part 1 — What you need

### Accounts (all free)

| Account | Why | Where |
|---|---|---|
| **GitHub** | Stores the code and hosts the website (GitHub Pages). You already have one (`NicoQDS`). | github.com |
| **Supabase** | Stores the calendar data and handles the logins. | supabase.com (you can sign up with your GitHub account) |

### Programs on your computer

| Program | Why | Status on your PC |
|---|---|---|
| **git** | Saves versions of the code and sends them to GitHub | ✅ installed (2.43) |
| **Python 3** | Only used to run a tiny local web server for testing (`python3 -m http.server`) | ✅ installed (3.12) |
| **A web browser** (Chrome or Firefox) | To open and test the app | ✅ |
| **A text editor** | To read and change the code. Recommended: **VS Code** (free, code.visualstudio.com) | optional, install if you like |

### Libraries — nothing to install

The app uses no `npm`, no build tools and no packages on your computer.
These libraries are downloaded **by the browser** from the jsDelivr CDN, at a fixed version written in `index.html`:

| Library | What it does in the app |
|---|---|
| **Bootstrap 5.3** | Look and layout: buttons, forms, the panel that slides up, pop-ups, messages, the grey "ghost" loading rows |
| **Bootstrap Icons** | The small icons (search, settings, add, today) |
| **supabase-js v2** | Login and reading/saving data in Supabase |
| **SortableJS** | Dragging events from one day to another with your finger |

The exact version numbers are listed here once the code is written:

| Library | Version |
|---|---|
| Bootstrap | 5.3.x (set in `index.html`) |
| Bootstrap Icons | set in `index.html` |
| supabase-js | 2.x (set in `index.html`) |
| SortableJS | set in `index.html` |

To update a library later: change its version number in `index.html`, test the app, then increase `APP_VERSION` (see Part 5).

---

## Part 2 — Set up Supabase (once)

### 2.1 Create the project
1. Go to supabase.com → **New project**.
2. Name: e.g. `calendario`. Choose a strong **database password** and save it somewhere safe (you rarely need it).
3. Region: choose one in Europe (e.g. Frankfurt).
4. Wait a minute while the project is created.

### 2.2 Create the database tables
1. In the left menu open **SQL Editor** → **New query**.
2. Open the file `supabase/schema.sql` from this project, copy **all** of it, and paste it into the editor.
3. Click **Run**. You should see "Success". This creates the tables, the security rules, the backup/restore function and the 4 starting places.

### 2.3 Turn off public sign-up
So that nobody else can create an account:
1. **Authentication** → **Sign In / Providers** (on some versions: **Providers → Email**).
2. Switch off **"Allow new users to sign up"**. Keep **Email** login enabled.

### 2.4 Create the two accounts
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter Nico's email and a password, and tick **"Auto Confirm User"**. Click **Create user**.
3. Repeat for Cri.
4. In the users list, click each user and copy their **User UID** (a long code like `3f2a9c1e-...`).

### 2.5 Allow the two accounts to use the data
Creating the accounts is not enough: the database only lets in users listed in the `members` table.
1. **SQL Editor** → **New query**, paste this, and replace the two codes with the User UIDs from step 2.4:
   ```sql
   insert into members (user_id, name) values
     ('PASTE-NICO-USER-UID-HERE', 'Nico'),
     ('PASTE-CRI-USER-UID-HERE',  'Cri');
   ```
2. Click **Run**.

### 2.6 Connect the app to Supabase
1. **Project Settings** → **API** (on newer versions: **API Keys** / **Data API**).
2. Copy the **Project URL** and the **anon public** key (on newer versions it may be called **publishable key**).
3. Open `js/config.js` and paste them where the comments say.
   This key is safe to put in public code: the security rules in the database decide what it can do.

### 2.7 Set the app's address (needed for password reset)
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
4. On the phones, the message *"New version available — Reload"* appears. Tap it.

---

## Part 6 — Install the app on the phone

- **iPhone (Safari):** open https://nicoqds.github.io/00/ → tap **Share** (square with arrow) → **Add to Home Screen** → **Add**.
- **Android (Chrome):** open the address → menu **⋮** → **Install app** (or **Add to Home screen**).

The app then opens full-screen from its icon, like a normal app.

---

## Part 7 — Using the app

| To… | Do this |
|---|---|
| Go back to today | Tap **Today** |
| Set where you sleep | Tap the day → choose the **place** (or "none" to clear it) |
| Add a day marker | Tap the day → pick an **emoji** |
| Add an event | Tap the day → **+ Add event** → fill in time, emoji, title, owner (Nico / Cri / Both) → **Save** |
| Make an event last several days | In the event form switch on **"Lasts several days"** and choose the **end date** |
| Add a birthday or anniversary | In the event form switch on **"Repeats every year"**. It then appears on that date every year. Changing, moving or deleting it changes **every year** |
| Move an event | Either open it and change the **date**, or **press and hold** it, drag it onto another day and let go. Tap **Undo** if it went to the wrong day |
| Edit or delete an event | Tap the event |
| Find an event | Tap 🔍 and type part of the title |
| Change places / colours of places | ⚙️ **Settings → Places** |
| Change language | ⚙️ **Settings → Language** |
| Log out | ⚙️ **Settings → Logout** |

Colours: **green = Nico**, **light blue = Cri**, **orange = both**.
Yellow rows are holidays; grey rows are weekends. Each Monday shows the week number.

### Forgotten password
1. On the login screen tap **Forgot password?** and enter your email.
2. Open the email from Supabase and tap the link. The app opens and asks for a new password.
3. If no email arrives within a few minutes (the free email service is limited), reset it from the dashboard instead: Supabase → **Authentication → Users** → click the user → **Send password recovery**, or delete and re-create the user (then update the `members` table as in step 2.5 with the new User UID).

---

## Part 8 — Backups

The free Supabase plan **does not back up your data**. Do it yourself, about once a month (the app reminds you after 30 days).

- **Make a backup:** ⚙️ **Settings → Download backup**. A file `calendario-backup-YYYY-MM-DD.json` is saved on the phone. Keep a copy somewhere safe too (e.g. email it to yourself or put it on Google Drive).
- **Restore a backup:** ⚙️ **Settings → Restore from backup** → choose the file → check the summary → confirm.
  ⚠️ This **replaces everything** in the calendar with the content of the file. Before restoring, the app automatically downloads a backup of the current data, just in case.

---

## Part 9 — Changing colours

- **Owner, holiday, weekend and today colours:** open `css/app.css`. At the very top there is a block of lines like:
  ```css
  --color-nico: #2EC07A;
  ```
  Change the colour code on that one line and the colour changes everywhere in the app. The block just below it holds the dark-mode colours.
  To pick colour codes, search "color picker" on Google.
- **Place colours:** in the app, ⚙️ **Settings → Places**.

After changing the code, publish it as in Part 5.

---

## Part 10 — Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Grey "ghost" rows and **"No connection — retrying…"** | The phone is offline. The app will load by itself when the connection returns. |
| Ghost rows forever, but the phone is online | The Supabase project may be **paused** (free projects pause after ~1 week of no use). Log in to supabase.com, open the project and click **Restore / Resume**. |
| "Invalid login credentials" | Wrong email or password. Use **Forgot password?** |
| You can log in but see no data / get permission errors | Your user is missing from the `members` table. Redo step 2.5. |
| The phone shows an old version | `APP_VERSION` was not increased in `sw.js`. Increase it and push again. Or close the app completely and reopen it. |
| Password reset link opens a wrong page | Check **Site URL** and **Redirect URLs** (step 2.7). |
| The local test page is blank | Make sure you opened `http://localhost:8000` (not the file directly) and that the server from Part 3 is running. |
