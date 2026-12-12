-- =====================================================================
-- TourMate — launch update: reports, feedback, admin moderation,
-- "Delete my account". Safe to run again.
-- How to use: Supabase -> SQL Editor -> New query -> paste ALL -> Run.
-- (Also included in schema.sql for new projects.)
-- =====================================================================

-- 1. REPORTS — players report a post or a chat message; only admins read them
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  post_id     uuid references public.posts (id) on delete cascade,
  message_id  uuid references public.messages (id) on delete cascade,
  reason      text not null check (char_length(reason) between 1 and 300),
  created_at  timestamptz not null default now(),
  constraint reports_one_target check ((post_id is null) <> (message_id is null))
);
create unique index if not exists reports_unique_post on public.reports (reporter_id, post_id) where post_id is not null;
create unique index if not exists reports_unique_message on public.reports (reporter_id, message_id) where message_id is not null;

-- 2. FEEDBACK — "Send feedback" from the app; only admins read it
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(trim(body)) between 1 and 2000),
  created_at  timestamptz not null default now()
);

alter table public.reports  enable row level security;
alter table public.feedback enable row level security;

drop policy if exists "reports: insert own"  on public.reports;
drop policy if exists "reports: admin read"  on public.reports;
drop policy if exists "reports: admin delete" on public.reports;
create policy "reports: insert own"   on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports: admin read"   on public.reports for select to authenticated using ((select public.is_admin()));
create policy "reports: admin delete" on public.reports for delete to authenticated using ((select public.is_admin()));

drop policy if exists "feedback: insert own"   on public.feedback;
drop policy if exists "feedback: admin read"   on public.feedback;
drop policy if exists "feedback: admin delete" on public.feedback;
create policy "feedback: insert own"   on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));
create policy "feedback: admin read"   on public.feedback for select to authenticated using ((select public.is_admin()));
create policy "feedback: admin delete" on public.feedback for delete to authenticated using ((select public.is_admin()));

revoke all on public.reports, public.feedback from anon;
grant select, insert, delete on public.reports, public.feedback to authenticated;

-- 3. ADMIN MODERATION — admins can delete ANY post or chat message
drop policy if exists "posts: delete own" on public.posts;
create policy "posts: delete own" on public.posts for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "messages: delete own" on public.messages;
create policy "messages: delete own" on public.messages for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- 4. DELETE MY ACCOUNT — removes the player and (by cascade) their profile,
--    posts, chat messages, reports and feedback. The app deletes the photo
--    files first.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'You are not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
