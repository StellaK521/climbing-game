-- Run this once in the Supabase project: SQL Editor > New query > paste > Run.
-- It makes the table that keeps each player's progress. Running it again changes nothing.

create table if not exists public.saves (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) < 20000),   -- what save.js remembers
  version integer not null default 1   -- goes up with every save, so two devices cannot overwrite each other
);

-- The key in settings.js is public, so these rules are what keeps saves apart:
-- a player can only read and change their own row, and nobody can do anything without an account.
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update on public.saves to authenticated;

drop policy if exists "read your own save" on public.saves;
create policy "read your own save" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "make your own save" on public.saves;
create policy "make your own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "change your own save" on public.saves;
create policy "change your own save" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
