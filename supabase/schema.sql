-- =====================================================================
-- TourMate — database schema + security rules (RLS) for Supabase
-- How to use: Supabase -> SQL Editor -> New query -> paste ALL of this
-- file -> Run. It is safe to run again (it will not delete your data).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PROFILES — one row per player (id = the anonymous auth user id)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 60),
  country     text not null check (char_length(trim(country)) between 1 and 60),
  tour        text not null check (tour in ('men', 'women')),
  whatsapp    text check (whatsapp is null or char_length(whatsapp) <= 30),
  telegram    text check (telegram is null or char_length(telegram) <= 40),
  instagram   text check (instagram is null or char_length(instagram) <= 40),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- at least one contact is required
  constraint profiles_has_contact check (
    coalesce(nullif(trim(whatsapp), ''), nullif(trim(telegram), ''), nullif(trim(instagram), '')) is not null
  )
);

-- ---------------------------------------------------------------------
-- 2. TOURNAMENTS — any player can add one
-- ---------------------------------------------------------------------
create table if not exists public.tournaments (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 100),
  city        text not null check (char_length(trim(city)) between 1 and 60),
  country     text not null check (char_length(trim(country)) between 1 and 60),
  category    text not null check (char_length(trim(category)) between 1 and 20),
  start_date  date not null,
  end_date    date not null,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint tournaments_dates check (end_date >= start_date)
);
create index if not exists tournaments_start_date_idx on public.tournaments (start_date);

-- ---------------------------------------------------------------------
-- 3. ATTENDANCES — "I'm going" (one per player per tournament)
-- ---------------------------------------------------------------------
create table if not exists public.attendances (
  id             uuid primary key default gen_random_uuid(),
  tournament_id  uuid not null references public.tournaments (id) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  arrival_date   date not null,
  departure_date date not null,
  created_at     timestamptz not null default now(),
  constraint attendances_dates check (departure_date >= arrival_date),
  constraint attendances_unique unique (tournament_id, user_id)
);
create index if not exists attendances_tournament_idx on public.attendances (tournament_id);
create index if not exists attendances_user_idx on public.attendances (user_id);

-- ---------------------------------------------------------------------
-- 4. POSTS — announcements inside a tournament
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id             uuid primary key default gen_random_uuid(),
  tournament_id  uuid not null references public.tournaments (id) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category       text not null check (category in ('roommate', 'transfer', 'practice', 'stringing', 'bring_sell')),
  body           text not null check (char_length(trim(body)) between 1 and 1000),
  event_date     date,
  price          text check (price is null or char_length(price) <= 30),
  is_closed      boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists posts_tournament_idx on public.posts (tournament_id, created_at desc);
create index if not exists posts_user_idx on public.posts (user_id);

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
--    Everyone who is signed in (including anonymous players) can READ.
--    You can only CREATE / CHANGE / DELETE your own rows.
-- ---------------------------------------------------------------------
alter table public.profiles    enable row level security;
alter table public.tournaments enable row level security;
alter table public.attendances enable row level security;
alter table public.posts       enable row level security;

-- PROFILES
drop policy if exists "profiles: read"   on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
drop policy if exists "profiles: delete own" on public.profiles;
create policy "profiles: read"       on public.profiles for select to authenticated using (true);
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: delete own" on public.profiles for delete to authenticated using (id = (select auth.uid()));

-- TOURNAMENTS
drop policy if exists "tournaments: read"       on public.tournaments;
drop policy if exists "tournaments: insert own" on public.tournaments;
drop policy if exists "tournaments: update own" on public.tournaments;
drop policy if exists "tournaments: delete own" on public.tournaments;
create policy "tournaments: read"       on public.tournaments for select to authenticated using (true);
create policy "tournaments: insert own" on public.tournaments for insert to authenticated with check (created_by = (select auth.uid()));
create policy "tournaments: update own" on public.tournaments for update to authenticated using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "tournaments: delete own" on public.tournaments for delete to authenticated using (created_by = (select auth.uid()));

-- ATTENDANCES
drop policy if exists "attendances: read"       on public.attendances;
drop policy if exists "attendances: insert own" on public.attendances;
drop policy if exists "attendances: update own" on public.attendances;
drop policy if exists "attendances: delete own" on public.attendances;
create policy "attendances: read"       on public.attendances for select to authenticated using (true);
create policy "attendances: insert own" on public.attendances for insert to authenticated with check (user_id = (select auth.uid()));
create policy "attendances: update own" on public.attendances for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "attendances: delete own" on public.attendances for delete to authenticated using (user_id = (select auth.uid()));

-- POSTS
drop policy if exists "posts: read"       on public.posts;
drop policy if exists "posts: insert own" on public.posts;
drop policy if exists "posts: update own" on public.posts;
drop policy if exists "posts: delete own" on public.posts;
create policy "posts: read"       on public.posts for select to authenticated using (true);
create policy "posts: insert own" on public.posts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "posts: update own" on public.posts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "posts: delete own" on public.posts for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 6. Keep updated_at fresh on profile edits
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 7. Table permissions for the API (RLS above still decides which rows)
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.tournaments, public.attendances, public.posts from anon;
grant select, insert, update, delete on public.profiles, public.tournaments, public.attendances, public.posts to authenticated;
