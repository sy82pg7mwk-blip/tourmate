-- =====================================================================
-- TourMate — email confirmation update.
-- Removes the old "Save my account" function, which attached an email to an
-- account WITHOUT checking that the email belongs to the player. The app now
-- sends a confirmation link instead (no database function needed).
-- How to use: Supabase -> SQL Editor -> New query -> paste -> Run.
-- (It is also included at the end of schema.sql.)
-- =====================================================================
drop function if exists public.save_anonymous_account(text, text);
