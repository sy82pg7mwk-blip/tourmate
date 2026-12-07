-- =====================================================================
-- TourMate — "Save my account": turns the current anonymous account into
-- a normal email + password account. Same user id, so the profile, posts,
-- avatar and is_admin all stay. No email is sent.
-- How to use: Supabase -> SQL Editor -> New query -> paste -> Run.
-- (It is also included at the end of schema.sql.)
-- =====================================================================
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
