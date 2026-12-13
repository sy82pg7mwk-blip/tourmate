-- =====================================================================
-- TourMate — chat update: replies, reactions, photos, editing, unread
-- counters. Group chats only (private chats were removed: players write
-- privately on WhatsApp / Telegram / Instagram). Safe to run again.
-- How to use: Supabase -> SQL Editor -> New query -> paste ALL -> Run.
-- (Also included in schema.sql for new projects.)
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
