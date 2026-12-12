-- =====================================================================
-- TourMate — chat update: private chats, replies, reactions, photos,
-- editing, unread counters. Safe to run again.
-- How to use: Supabase -> SQL Editor -> New query -> paste ALL -> Run.
-- (Also included in schema.sql for new projects.)
-- =====================================================================

-- 1. PRIVATE CHATS (one-to-one). user1 < user2, one chat per pair.
create table if not exists public.dm_threads (
  id              uuid primary key default gen_random_uuid(),
  user1           uuid not null references public.profiles (id) on delete cascade,
  user2           uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint dm_threads_order check (user1 < user2),
  constraint dm_threads_pair unique (user1, user2)
);
create index if not exists dm_threads_user2_idx on public.dm_threads (user2);

-- Is the signed-in player one of the two people in this private chat?
create or replace function public.is_thread_member(p_thread uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.dm_threads t
    where t.id = p_thread and (select auth.uid()) in (t.user1, t.user2)
  );
$$;

-- 2. MESSAGES: a message lives either in a place chat or in a private chat;
--    it can answer another message, carry a photo, and be edited.
alter table public.messages alter column section_id drop not null;
alter table public.messages add column if not exists thread_id uuid references public.dm_threads (id) on delete cascade;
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
alter table public.messages drop constraint if exists messages_one_room;
alter table public.messages add constraint messages_one_room
  check ((section_id is null) <> (thread_id is null));
create index if not exists messages_thread_idx on public.messages (thread_id, created_at desc);

drop policy if exists "messages: read"       on public.messages;
drop policy if exists "messages: insert own" on public.messages;
drop policy if exists "messages: update own" on public.messages;
drop policy if exists "messages: delete own" on public.messages;
-- place chats: every player; private chats: only the two people
-- (and an admin, but only for a message somebody reported)
create policy "messages: read" on public.messages for select to authenticated using (
  section_id is not null
  or (select public.is_thread_member(thread_id))
  or ((select public.is_admin()) and exists (select 1 from public.reports r where r.message_id = messages.id))
);
create policy "messages: insert own" on public.messages for insert to authenticated with check (
  user_id = (select auth.uid())
  and (section_id is not null or (select public.is_thread_member(thread_id)))
);
create policy "messages: update own" on public.messages for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "messages: delete own" on public.messages for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.messages from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (section_id, thread_id, body, reply_to, image_url) on public.messages to authenticated;
grant update (body) on public.messages to authenticated;   -- only the text can be edited

-- edited mark + "last message" time of a private chat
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

create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.thread_id is not null then
    update public.dm_threads set last_message_at = new.created_at where id = new.thread_id;
  end if;
  return new;
end;
$$;
drop trigger if exists messages_touch_thread on public.messages;
create trigger messages_touch_thread after insert on public.messages
  for each row execute function public.messages_after_insert();

alter table public.dm_threads enable row level security;
drop policy if exists "dm_threads: read own" on public.dm_threads;
create policy "dm_threads: read own" on public.dm_threads for select to authenticated
  using ((select auth.uid()) in (user1, user2));
revoke all on public.dm_threads from anon, authenticated;
grant select on public.dm_threads to authenticated;

-- Open (or create) the private chat with another player. Returns its id.
create or replace function public.open_dm(p_other uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  a uuid; b uuid; tid uuid;
begin
  if me is null then raise exception 'You are not signed in'; end if;
  if p_other is null or p_other = me then raise exception 'You cannot message yourself'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'Create your profile first'; end if;
  if not exists (select 1 from public.profiles where id = p_other) then raise exception 'This player was not found'; end if;
  a := least(me, p_other); b := greatest(me, p_other);
  insert into public.dm_threads (user1, user2) values (a, b) on conflict (user1, user2) do nothing;
  select id into tid from public.dm_threads where user1 = a and user2 = b;
  return tid;
end;
$$;
revoke execute on function public.open_dm(uuid) from public, anon;
grant execute on function public.open_dm(uuid) to authenticated;
revoke execute on function public.is_thread_member(uuid) from public, anon;
grant execute on function public.is_thread_member(uuid) to authenticated;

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
-- you see / add reactions only on messages you can see
create policy "reactions: read" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id));
create policy "reactions: insert own" on public.message_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id));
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
  room_id      uuid not null,             -- a place id or a private chat id
  last_read_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.chat_reads enable row level security;
drop policy if exists "chat_reads: own" on public.chat_reads;
create policy "chat_reads: own" on public.chat_reads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.chat_reads from anon, authenticated;
grant select, insert, update, delete on public.chat_reads to authenticated;

-- Unread messages per room. Place chats count only after you opened them once.
create or replace function public.my_unread()
returns table (room_id uuid, unread int) language sql stable security invoker set search_path = '' as $$
  select coalesce(m.section_id, m.thread_id) as room_id, count(*)::int as unread
  from public.messages m
  left join public.chat_reads r
    on r.user_id = (select auth.uid()) and r.room_id = coalesce(m.section_id, m.thread_id)
  where m.user_id <> (select auth.uid())
    and (
      (m.thread_id is not null and m.created_at > coalesce(r.last_read_at, '-infinity')
        and exists (select 1 from public.dm_threads t where t.id = m.thread_id))   -- only my own private chats
      or (m.section_id is not null and r.last_read_at is not null and m.created_at > r.last_read_at)
    )
  group by 1;
$$;

-- My private chats: the other player, the last message and unread count.
create or replace function public.my_chats()
returns table (
  thread_id uuid, last_message_at timestamptz,
  other_id uuid, other_name text, other_country text, other_avatar text,
  last_body text, last_image text, last_user uuid, unread int
) language sql stable security invoker set search_path = '' as $$
  select t.id, t.last_message_at,
         p.id, p.name, p.country, p.avatar_url,
         lm.body, lm.image_url, lm.user_id,
         (select count(*)::int from public.messages m
           where m.thread_id = t.id and m.user_id <> (select auth.uid())
             and m.created_at > coalesce((select r.last_read_at from public.chat_reads r
                                          where r.user_id = (select auth.uid()) and r.room_id = t.id), '-infinity'))
  from public.dm_threads t
  join public.profiles p on p.id = case when t.user1 = (select auth.uid()) then t.user2 else t.user1 end
  left join lateral (
    select m.body, m.image_url, m.user_id from public.messages m
    where m.thread_id = t.id order by m.created_at desc limit 1
  ) lm on true
  where (select auth.uid()) in (t.user1, t.user2)
    and lm.user_id is not null           -- hide empty chats
  order by t.last_message_at desc;
$$;
revoke execute on function public.my_unread(), public.my_chats() from public, anon;
grant execute on function public.my_unread(), public.my_chats() to authenticated;

-- 5. REALTIME — live edits, reactions and new private chats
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
