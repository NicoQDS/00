-- =============================================================================
-- weight.sql — the database part of the Peso (weight) app
-- =============================================================================
--
-- WHAT THIS FILE IS
--   Everything the Peso app stores in Supabase:
--     1. wt_entries  — the weights: one row per person per day
--     2. wt_profiles — each person's goal weight and height (for the BMI)
--     3. table rights + security rules (RLS): whoever has 'weight' access
--        sees both people's rows, but changes only their OWN
--   All tables start with "wt_" so they never clash with other apps.
--
--   PRIVACY: this file is in a PUBLIC repo. It creates EMPTY tables only.
--
-- HOW IT FITS WITH THE OTHER FILES
--   - Run AFTER supabase/00-core.sql: the security rules here use has_app(),
--     which that file creates.
--   - The app talks to these tables from apps/weight/js/db.js.
--   - The design is described in docs/weight.md §5.
--
-- WHERE TO RUN IT
--   Supabase dashboard → "SQL Editor" → "New query" → paste ALL of this file →
--   "Run". You should see "Success. No rows returned".
--   If Supabase warns about "destructive operations", that's the
--   "drop policy if exists" lines (they only replace older copies of the
--   rules, never data). Click "Run query".
--
-- SAFE TO RUN AGAIN
--   Running it twice doesn't fail and doesn't delete data. Existing tables are
--   kept, rules are re-created.
--   Note: changing a column below and re-running does NOT change an existing
--   table; that needs an "alter table".
--
-- GIVING ACCESS
--   The last lines of this file give 'weight' access to every member, i.e.
--   Nico and Cri. Without that row the app isn't in the ☰ menu.
--
-- WORDS USED BELOW: see the top of calendar.sql ("check", "references") and of
--   networth.sql ("default auth.uid()"). Also:
--   - "numeric(4,1)": an exact number with up to 4 digits, 1 of them after the
--     decimal point (e.g. 123.4).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. TABLE: wt_entries — the weights
-- -----------------------------------------------------------------------------
create table if not exists public.wt_entries (
  -- Whose weight it is: filled in by itself. If the person is removed from
  -- members, their weights go too.
  user_id uuid not null default auth.uid()
          references public.members (user_id) on delete cascade,

  -- The day of the weight: today, or a past day chosen in the form.
  day     date not null,

  -- The weight in kilograms. The limits only catch typing mistakes (724 for 72,4);
  -- they are the same as in apps/weight/js/values.js.
  kg      numeric(4,1) not null check (kg between 20 and 300),

  -- One weight per person per day: saving again the same day replaces it.
  primary key (user_id, day)
);

comment on table public.wt_entries is
  'Weight: one row per person per day (docs/weight.md §3.5).';


-- -----------------------------------------------------------------------------
-- 2. TABLE: wt_profiles — goal and height
-- -----------------------------------------------------------------------------
-- At most one row per person. Both values are optional (null = not set).
create table if not exists public.wt_profiles (
  user_id   uuid primary key default auth.uid()
            references public.members (user_id) on delete cascade,

  -- The weight you would like to reach, in kilograms.
  goal_kg   numeric(4,1) check (goal_kg between 20 and 300),

  -- The height in centimetres: only needed to work out the BMI.
  height_cm numeric(4,1) check (height_cm between 100 and 250)
);

comment on table public.wt_profiles is
  'Weight: each person''s goal and height (docs/weight.md §3.6).';


-- -----------------------------------------------------------------------------
-- 3. TABLE RIGHTS + SECURITY RULES (RLS)
-- -----------------------------------------------------------------------------
-- Two layers, as in networth.sql:
--   a) GRANT: what logged-in people may do at all. Not-logged-in visitors
--      ("anon") may do nothing.
--   b) RLS:   ...but only if has_app('weight') is true for them. They READ both
--      people's rows, and change only their OWN (user_id = the logged-in person).
revoke all on table public.wt_entries, public.wt_profiles from anon, authenticated;
grant select, insert, update, delete on table public.wt_entries to authenticated;
grant select, insert, update on table public.wt_profiles to authenticated;

alter table public.wt_entries  enable row level security;
alter table public.wt_profiles enable row level security;

-- Reading: everyone's rows.
-- "(select ...)" makes the database check it once per request, not once per row.
drop policy if exists "wt_entries: read all" on public.wt_entries;
create policy "wt_entries: read all"
  on public.wt_entries
  for select
  to authenticated
  using ((select public.has_app('weight')));

drop policy if exists "wt_profiles: read all" on public.wt_profiles;
create policy "wt_profiles: read all"
  on public.wt_profiles
  for select
  to authenticated
  using ((select public.has_app('weight')));

-- Changing: only your own rows. "using" = which rows you can change;
-- "with check" = what a row must be like after you save it.
drop policy if exists "wt_entries: own rows" on public.wt_entries;
create policy "wt_entries: own rows"
  on public.wt_entries
  for all
  to authenticated
  using      (user_id = (select auth.uid()) and (select public.has_app('weight')))
  with check (user_id = (select auth.uid()) and (select public.has_app('weight')));

drop policy if exists "wt_profiles: own rows" on public.wt_profiles;
create policy "wt_profiles: own rows"
  on public.wt_profiles
  for all
  to authenticated
  using      (user_id = (select auth.uid()) and (select public.has_app('weight')))
  with check (user_id = (select auth.uid()) and (select public.has_app('weight')));


-- -----------------------------------------------------------------------------
-- 4. ACCESS: give the app to every member (Nico and Cri)
-- -----------------------------------------------------------------------------
-- "on conflict do nothing" = who already has it is left as is.
insert into public.app_access (user_id, app)
select user_id, 'weight' from public.members
on conflict do nothing;
