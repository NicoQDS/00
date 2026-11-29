-- =============================================================================
-- 00-core.sql — the shared part of the 00 database
-- =============================================================================
--
-- WHAT THIS FILE IS
--   The database "foundation" that every app of 00 builds on. It creates:
--     1. members      — the list of people allowed to use 00 at all (Nico, Cri)
--     2. app_access   — which person may use which app (e.g. Nico → calendar)
--     3. is_member()  — a helper that answers "is the logged-in person in members?"
--     4. has_app(id)  — a helper that answers "may the logged-in person use app <id>?"
--     5. the security rules (RLS policies) that protect the two tables
--
-- HOW IT FITS WITH THE OTHER FILES
--   - Run this file FIRST. Every app's own SQL file (e.g. supabase/calendar.sql)
--     uses has_app() in its security rules, so has_app() must exist before them.
--   - The app's JavaScript (core/js/supabase.js) reads app_access to decide which
--     apps to show in the ☰ menu.
--   - The rows in members and app_access are added by hand, see GUIDE.md step 2.5.
--   - The design is described in SPEC.md §2 and §5.
--
-- WHERE TO RUN IT
--   Supabase dashboard → left menu "SQL Editor" → "New query" → paste ALL of this
--   file → click "Run". You should see "Success. No rows returned".
--   If Supabase warns that the query contains "destructive operations", that is
--   because of the "drop policy if exists" lines below (they only remove an old
--   copy of a rule so it can be re-created). Click "Run query" to continue.
--
-- SAFE TO RUN AGAIN
--   Every statement is written so that running the file a second time does not
--   fail and does not delete any data (it skips what already exists and re-creates
--   the rules and helpers). Useful if you change something here later.
--
-- A FEW WORDS USED BELOW
--   - "auth.users": Supabase's own table of login accounts (email + password).
--     We don't create it; Supabase does. We only point to it.
--   - "auth.uid()": a Supabase function that returns the id of the person who is
--     logged in and making the request (or nothing if nobody is logged in).
--   - "uuid": a long unique code like 3f2a9c1e-7b... used as an id.
--   - "RLS" (Row Level Security): rules that the DATABASE checks on every request,
--     deciding which rows each person may see or change. This is the real
--     protection of 00: even someone who calls Supabase directly, without our app,
--     is stopped by these rules.
--   - Roles: Supabase gives every request a "role". "anon" = not logged in,
--     "authenticated" = logged in. We give rights only to "authenticated".
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. TABLE: members — who can use 00 at all
-- -----------------------------------------------------------------------------
-- One row per person. Having a login account (auth.users) is NOT enough to use
-- 00: you must also be listed here.
create table if not exists public.members (
  -- The person's login id. "references auth.users" means it must be an id that
  -- really exists in Supabase's account list. "on delete cascade" means: if the
  -- account is deleted in the dashboard, this row disappears with it.
  user_id uuid primary key references auth.users (id) on delete cascade,

  -- The name shown in the app, e.g. 'Nico' or 'Cri'. "not null" = required.
  name    text not null
);

comment on table public.members is
  'People allowed to use 00 (SPEC.md §5). Edited only from the Supabase dashboard.';


-- -----------------------------------------------------------------------------
-- 2. TABLE: app_access — who can use which app
-- -----------------------------------------------------------------------------
-- One row per person per app. Example: (Nico's id, 'calendar') means Nico may
-- use the calendar. No row = no access.
create table if not exists public.app_access (
  -- The person. "references public.members" means the person must be in members
  -- first. "on delete cascade": removing someone from members also removes all
  -- their app rows.
  user_id uuid not null references public.members (user_id) on delete cascade,

  -- The app id, as listed in SPEC.md §1 (e.g. 'calendar').
  app     text not null,

  -- The pair (person, app) is the key: the same person can't be listed twice for
  -- the same app.
  primary key (user_id, app)
);

comment on table public.app_access is
  'Which member may use which app of 00 (SPEC.md §2.2). Edited only from the Supabase dashboard.';


-- -----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS: is_member() and has_app()
-- -----------------------------------------------------------------------------
-- These answer a yes/no question about the person making the current request.
-- Every app's security rules call has_app('<app id>'), so the "who may use what"
-- rule is written only once, here.
--
-- Why "security definer"?
--   Normally a function runs with the rights of the person calling it. "security
--   definer" makes it run with the rights of its owner (the database admin). We
--   need that because these helpers read members/app_access, which are themselves
--   protected by RLS; without it, the check could get stuck checking itself.
--   It is safe because the functions only ever look at the CALLER's own rows
--   (auth.uid()) and only return true/false.
--
-- Why "set search_path = ''"?
--   It forces every table name inside to be written in full (public.members),
--   so nobody can trick the function into reading a different table with the
--   same name. Recommended by Supabase for every "security definer" function.
--
-- Why "stable"?
--   It tells the database the answer doesn't change during one request, so it
--   can compute it once instead of once per row (faster).

-- is_member(): true when the logged-in person is in members.
-- Used by: the app (to block logged-in accounts that are not Nico or Cri).
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members
    where user_id = auth.uid()
  );
$$;

-- has_app(app_id): true when the logged-in person may use the app "app_id".
-- Input:   app_id — the app's id, e.g. 'calendar'.
-- Returns: true / false. Always false when nobody is logged in.
-- Used by: the RLS policies of every app table (e.g. all cal_ tables), and by
--          the app's access check when a page opens.
create or replace function public.has_app(app_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_access
    where user_id = auth.uid()
      and app = app_id
  );
$$;

-- Who may call these functions: only logged-in people. ("public" here means
-- "everyone"; Supabase also gives "anon" rights to new functions by default, so
-- we take both away and give the right back to "authenticated" only.)
revoke execute on function public.is_member()     from public, anon;
revoke execute on function public.has_app(text)   from public, anon;
grant  execute on function public.is_member()     to authenticated;
grant  execute on function public.has_app(text)   to authenticated;


-- -----------------------------------------------------------------------------
-- 4. TABLE RIGHTS (who may even try to read the tables)
-- -----------------------------------------------------------------------------
-- Two layers of protection work together:
--   a) GRANT  = which roles may use a table at all (read / add / change / delete).
--   b) RLS    = among those, which ROWS each person may see or change.
-- Here: logged-in people may only READ (select). Nobody can add, change or delete
-- rows from the app; that is done only in the Supabase dashboard (which uses an
-- admin role that is not affected by these rules).
-- Not-logged-in visitors ("anon") get no rights at all.
revoke all on table public.members, public.app_access from anon, authenticated;
grant select on table public.members, public.app_access to authenticated;


-- -----------------------------------------------------------------------------
-- 5. SECURITY RULES (RLS) on members and app_access
-- -----------------------------------------------------------------------------
-- Turn RLS on. From now on, a request sees NO rows unless a policy below allows it.
alter table public.members    enable row level security;
alter table public.app_access enable row level security;

-- A "policy" is one rule: "for this kind of request (select = read), by these
-- roles, a row is allowed when this condition is true".
-- "drop policy if exists" first removes an older copy, so the file can be re-run.
--
-- "(select auth.uid())" instead of just "auth.uid()": same result, but the
-- database computes it once per request instead of once per row (Supabase's
-- recommended way).

-- Rule: each person can read only their OWN row in members.
drop policy if exists "members: read own row" on public.members;
create policy "members: read own row"
  on public.members
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Rule: each person can read only their OWN rows in app_access
-- (that's how the ☰ menu knows which apps to show you).
drop policy if exists "app_access: read own rows" on public.app_access;
create policy "app_access: read own rows"
  on public.app_access
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- No insert / update / delete policies exist on purpose: with RLS on and no
-- policy for those actions, they are always refused from the app.

-- =============================================================================
-- Done. Next: run supabase/calendar.sql (GUIDE.md step 2.2).
-- =============================================================================
