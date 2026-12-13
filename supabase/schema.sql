-- =====================================================================
-- TourMate v3 — database + photo storage + security rules (RLS)
-- How to use: Supabase -> SQL Editor -> New query -> paste ALL of this
-- file -> Run. Safe to run again (it keeps profiles, sections, posts and
-- chat). It removes the old v1 tables (tournaments, "I'm going").
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Remove old v1 tables (tournaments / attendances / old posts)
-- ---------------------------------------------------------------------
drop table if exists public.attendances cascade;
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'posts' and column_name = 'tournament_id') then
    drop table public.posts cascade;
  end if;
end $$;
drop table if exists public.tournaments cascade;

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
  constraint profiles_has_contact check (
    coalesce(nullif(trim(whatsapp), ''), nullif(trim(telegram), ''), nullif(trim(instagram), '')) is not null
  )
);
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles drop constraint if exists profiles_avatar_url_len;
alter table public.profiles add constraint profiles_avatar_url_len check (avatar_url is null or char_length(avatar_url) <= 500);

-- Helper: is the current user an admin? (used by the rules below)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = (select auth.uid())), false);
$$;

-- ---------------------------------------------------------------------
-- 2. SECTIONS — places where tournaments are held (e.g. "Monastir",
--    "Antalya — Megasaray", or a whole country like "Tunisia").
--    Only admins can add / edit / delete them. Deleting a place also
--    deletes its posts and chat messages.
-- ---------------------------------------------------------------------
create table if not exists public.sections (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 60),
  flag        text check (flag is null or char_length(flag) <= 16),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.sections add column if not exists country text;
alter table public.sections drop constraint if exists sections_country_len;
alter table public.sections add constraint sections_country_len check (country is null or char_length(country) <= 60);
-- the same place name may exist in different countries
alter table public.sections drop constraint if exists sections_name_key;
insert into public.sections (name, country, flag, sort_order)
select 'Tunisia', null, '🇹🇳', 0
where not exists (select 1 from public.sections);

-- ---------------------------------------------------------------------
-- 3. POSTS — the feed inside a section
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.sections (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category    text not null check (category in ('roommate', 'transfer', 'practice', 'stringing', 'bring_sell')),
  body        text not null check (char_length(trim(body)) between 1 and 1000),
  event_date  date,
  price       text check (price is null or char_length(price) <= 30),
  is_closed   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists posts_section_idx on public.posts (section_id, created_at desc);
create index if not exists posts_user_idx on public.posts (user_id);

-- ---------------------------------------------------------------------
-- 4. MESSAGES — the shared chat of a section
-- ---------------------------------------------------------------------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.sections (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(trim(body)) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists messages_section_idx on public.messages (section_id, created_at desc);

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
--    Signed-in players (anonymous too) can READ everything.
--    You can only create / change / delete YOUR OWN rows.
--    Sections (countries) can only be changed by admins.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.sections enable row level security;
alter table public.posts    enable row level security;
alter table public.messages enable row level security;

-- PROFILES
drop policy if exists "profiles: read"       on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
drop policy if exists "profiles: delete own" on public.profiles;
create policy "profiles: read"       on public.profiles for select to authenticated using (true);
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: delete own" on public.profiles for delete to authenticated using (id = (select auth.uid()));

-- SECTIONS
drop policy if exists "sections: read"         on public.sections;
drop policy if exists "sections: admin insert" on public.sections;
drop policy if exists "sections: admin update" on public.sections;
drop policy if exists "sections: admin delete" on public.sections;
create policy "sections: read"         on public.sections for select to authenticated using (true);
create policy "sections: admin insert" on public.sections for insert to authenticated with check ((select public.is_admin()));
create policy "sections: admin update" on public.sections for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "sections: admin delete" on public.sections for delete to authenticated using ((select public.is_admin()));

-- POSTS
drop policy if exists "posts: read"       on public.posts;
drop policy if exists "posts: insert own" on public.posts;
drop policy if exists "posts: update own" on public.posts;
drop policy if exists "posts: delete own" on public.posts;
create policy "posts: read"       on public.posts for select to authenticated using (true);
create policy "posts: insert own" on public.posts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "posts: update own" on public.posts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "posts: delete own" on public.posts for delete to authenticated using (user_id = (select auth.uid()));

-- MESSAGES (no editing, only send and delete own)
drop policy if exists "messages: read"       on public.messages;
drop policy if exists "messages: insert own" on public.messages;
drop policy if exists "messages: delete own" on public.messages;
create policy "messages: read"       on public.messages for select to authenticated using (true);
create policy "messages: insert own" on public.messages for insert to authenticated with check (user_id = (select auth.uid()));
create policy "messages: delete own" on public.messages for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 6. Table permissions for the API (RLS above still decides which rows)
--    Players can NOT set "is_admin" themselves: they may only write the
--    columns listed below. You switch is_admin on in the Table Editor.
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.sections, public.posts, public.messages from anon;
revoke all on public.profiles, public.sections, public.posts, public.messages from authenticated;
grant select, delete on public.profiles to authenticated;
grant insert (id, name, country, tour, whatsapp, telegram, instagram, avatar_url) on public.profiles to authenticated;
grant update (name, country, tour, whatsapp, telegram, instagram, avatar_url) on public.profiles to authenticated;
grant select, insert, update, delete on public.sections, public.posts to authenticated;
grant select, insert, delete on public.messages to authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 7. Keep updated_at fresh on profile edits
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
-- 8. REALTIME — chat messages appear instantly
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 9. STORAGE — "avatars" bucket for profile photos
--    Anyone can view photos; a player can only upload/replace/delete
--    files inside their own folder: avatars/<their user id>/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: read"       on storage.objects;
drop policy if exists "avatars: insert own" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "avatars: insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- 10. "Save my account" (same as supabase/save-account.sql)
-- ---------------------------------------------------------------------
create or replace function public.save_anonymous_account(p_email text, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  e text := lower(trim(p_email));
begin
  if uid is null then
    raise exception 'You are not signed in';
  end if;
  if not exists (select 1 from auth.users where id = uid and is_anonymous) then
    raise exception 'This account is already saved';
  end if;
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email';
  end if;
  if char_length(coalesce(p_password, '')) < 6 or octet_length(p_password) > 72 then
    raise exception 'Password must be 6 to 72 characters';
  end if;
  if exists (select 1 from auth.users where lower(email) = e) then
    raise exception 'This email is already registered. Use another email, or log out and log in with it';
  end if;

  update auth.users
     set email = e,
         encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
         email_confirmed_at = now(),
         is_anonymous = false,
         raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                             || jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
         updated_at = now()
   where id = uid;

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, 'email',
          jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true, 'phone_verified', false),
          now(), now(), now());
end;
$$;

revoke execute on function public.save_anonymous_account(text, text) from public, anon;
grant execute on function public.save_anonymous_account(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 11. Launch: reports, feedback, admin moderation, delete my account
--     (same as supabase/update-launch.sql)
-- ---------------------------------------------------------------------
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

-- =====================================================================
-- 12. Chat: replies, reactions, photos, edits, unread (same as update-chat.sql)
-- =====================================================================

-- 1. Remove private chats (if an earlier version created them)
drop policy if exists "messages: read"       on public.messages;
drop policy if exists "messages: insert own" on public.messages;
drop policy if exists "messages: update own" on public.messages;
drop policy if exists "messages: delete own" on public.messages;
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'messages' and column_name = 'thread_id') then
    delete from public.messages where thread_id is not null;
  end if;
end $$;
alter table public.messages drop constraint if exists messages_one_room;
alter table public.messages drop column if exists thread_id;
drop index if exists public.messages_thread_idx;
drop function if exists public.my_chats();
drop function if exists public.open_dm(uuid);
drop function if exists public.is_thread_member(uuid);
drop table if exists public.dm_threads;
drop function if exists public.messages_after_insert() cascade;

-- 2. MESSAGES: can answer another message, carry a photo, be edited
alter table public.messages alter column section_id set not null;
alter table public.messages add column if not exists reply_to  uuid;
alter table public.messages add column if not exists image_url text;
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages drop constraint if exists messages_reply_to_fkey;
alter table public.messages add constraint messages_reply_to_fkey
  foreign key (reply_to) references public.messages (id) on delete set null;
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_body_ok;
alter table public.messages add constraint messages_body_ok
  check (char_length(body) <= 2000 and (char_length(trim(body)) > 0 or image_url is not null));
alter table public.messages drop constraint if exists messages_image_ok;
alter table public.messages add constraint messages_image_ok
  check (image_url is null or (char_length(image_url) <= 500 and image_url like 'https://%'));

create policy "messages: read"       on public.messages for select to authenticated using (true);
create policy "messages: insert own" on public.messages for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "messages: update own" on public.messages for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "messages: delete own" on public.messages for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.messages from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (section_id, body, reply_to, image_url) on public.messages to authenticated;
grant update (body) on public.messages to authenticated;   -- only the text can be edited

-- "edited" mark
create or replace function public.messages_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.body is distinct from old.body then new.edited_at = now(); end if;
  return new;
end;
$$;
drop trigger if exists messages_edited on public.messages;
create trigger messages_edited before update on public.messages
  for each row execute function public.messages_before_update();

-- 3. REACTIONS — one emoji per player per message (like WhatsApp)
create table if not exists public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji      text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🔥', '🙏', '🎾')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reactions enable row level security;
drop policy if exists "reactions: read"       on public.message_reactions;
drop policy if exists "reactions: insert own" on public.message_reactions;
drop policy if exists "reactions: update own" on public.message_reactions;
drop policy if exists "reactions: delete own" on public.message_reactions;
create policy "reactions: read"       on public.message_reactions for select to authenticated using (true);
create policy "reactions: insert own" on public.message_reactions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "reactions: update own" on public.message_reactions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reactions: delete own" on public.message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.message_reactions from anon, authenticated;
grant select, delete on public.message_reactions to authenticated;
grant insert (message_id, emoji) on public.message_reactions to authenticated;
grant update (emoji) on public.message_reactions to authenticated;

-- 4. READ MARKS — for the unread counters (badges)
create table if not exists public.chat_reads (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  room_id      uuid not null,             -- the place id
  last_read_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.chat_reads enable row level security;
drop policy if exists "chat_reads: own" on public.chat_reads;
create policy "chat_reads: own" on public.chat_reads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.chat_reads from anon, authenticated;
grant select, insert, update, delete on public.chat_reads to authenticated;

-- Unread messages per place (only places whose chat you opened at least once)
drop function if exists public.my_unread();
create function public.my_unread()
returns table (room_id uuid, unread int) language sql stable security invoker set search_path = '' as $$
  select m.section_id, count(*)::int
  from public.chat_reads r
  join public.messages m on m.section_id = r.room_id and m.created_at > r.last_read_at
  where r.user_id = (select auth.uid()) and m.user_id <> (select auth.uid())
  group by 1;
$$;
revoke execute on function public.my_unread() from public, anon;
grant execute on function public.my_unread() to authenticated;

-- 5. REALTIME — live edits and reactions
do $$
declare t text;
begin
  foreach t in array array['messages', 'message_reactions'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 6. STORAGE — "chat" bucket for photos in chats (max 5 MB, images only).
--    A player can only upload/delete files in their own folder chat/<id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat files: read own"   on storage.objects;
drop policy if exists "chat files: insert own" on storage.objects;
drop policy if exists "chat files: delete own" on storage.objects;
create policy "chat files: read own" on storage.objects for select to authenticated   -- to list my files when deleting my account
  using (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chat files: insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chat files: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text);
