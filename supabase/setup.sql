-- Run this once in the Supabase project: SQL Editor > New query > paste > Run.
-- It makes the table for the progress of players with an account, and the tables for the leaderboard. Running it again changes nothing.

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

-- A free Supabase project is paused after a week without use. .github/workflows/keep-awake.yml asks this every day.
create or replace function public.ping() returns timestamptz
  language sql stable set search_path = '' as $$ select pg_catalog.now() $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- ---------- The leaderboard ----------
-- The best climb of every player on each map. Only players who typed a name and pressed "Add me" are on it (leaderboard.js).
--
-- Nobody can read or change these tables from the game. It can only call the three functions at the end, and they check everything.
-- A game in a browser can always be fooled, so a made-up score cannot be ruled out. What is checked: every climb needs its own
-- ticket, with the time of the start on it, and the time since then has to be long enough for the metres.
--
-- To remove a player: Table Editor > players > set "removed" to true. They are gone from every map, and cannot come back with that account.

create table if not exists public.players (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 12),
  removed boolean not null default false
);
-- What the tickets are signed with. It is made here, and never leaves the database
create table if not exists public.ticket_secret (
  one boolean primary key default true check (one),
  secret text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
insert into public.ticket_secret default values on conflict do nothing;
create table if not exists public.climbs (
  board text not null,
  player uuid not null references public.players on delete cascade,
  metres integer not null,
  at timestamptz not null default now(),
  ticket text not null unique,   -- so that one ticket is for one player
  primary key (board, player)
);
-- Who gets to the top of El Capitan has a time too, in whole seconds. The fastest of them are first, and then everyone else by metres:
-- the highest "score" is the best climb
alter table public.climbs add column if not exists seconds integer;
alter table public.climbs add column if not exists score integer generated always as (coalesce(1000000 - seconds, metres)) stored;
drop index if exists public.climbs_best;
create index if not exists climbs_score on public.climbs (board, score desc, at);

alter table public.players enable row level security;
alter table public.ticket_secret enable row level security;
alter table public.climbs enable row level security;
revoke all on public.players, public.ticket_secret, public.climbs from anon, authenticated;

-- Before there were times it had no "seconds"
drop function if exists public.climb_add(text, integer, text);

-- The highest climb that is possible on each board. The gym has one for every level. Nothing for a board that does not exist
create or replace function public.board_top(board text) returns integer language sql immutable set search_path = '' as $$
  select case when board = 'cap' then 910 when board in ('tree', 'cliff', 'sea', 'snow', 'gymEasy', 'gym', 'gymHard') then 5000 end
$$;

-- Everyone can read the names, so rude ones are refused
create or replace function public.rude_name(name text) returns boolean language plpgsql immutable set search_path = '' as $$
declare
  -- anywhere in a name, also with numbers for letters, or with letters repeated or spaced out
  anywhere constant text[] := array['fuck', 'fuk', 'shit', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'pussy', 'penis', 'vagina', 'dildo', 'porn', 'wank', 'hitler', 'kaffir', 'rapist', 'jizz', 'bastard', 'asshole', 'arsehole', 'blowjob', 'boner', 'retard', 'poes', 'naai', 'doos'];
  -- only as a whole word, because they are inside ordinary names and words
  words constant text[] := array['ass', 'arse', 'cock', 'dick', 'cum', 'tit', 'tits', 'fag', 'slut', 'rape', 'sex', 'nazi', 'kkk', 'piss', 'twat', 'coon', 'spic', 'kike', 'paki', 'dyke', 'tranny', 'kak', 'kont', 'piel', 'hoer'];
  plain text := translate(regexp_replace(lower(normalize(name, NFD)), '[\u0300-\u036f]', '', 'g'), '01345789!', 'oieastbgi');
  together text := regexp_replace(plain, '[^[:alpha:]]', '', 'g');
  w text;
begin
  foreach w in array anywhere loop
    if strpos(together, w) > 0 or strpos(regexp_replace(together, '(.)\1+', '\1', 'g'), regexp_replace(w, '(.)\1+', '\1', 'g')) > 0 then return true; end if;
  end loop;
  return together = any(words) or regexp_split_to_array(plain, '[^[:alpha:]]+') && words;
end $$;

-- A ticket is "board.time.number.signature", so nothing has to be kept until the climb is over
create or replace function public.sign_ticket(words text) returns text language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(s.secret || encode(sha256(convert_to(s.secret || words, 'UTF8')), 'hex'), 'UTF8')), 'hex') from public.ticket_secret s
$$;

-- The start of a climb, for everyone, also without an account
create or replace function public.climb_start(board text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  words constant text := climb_start.board || '.' || floor(extract(epoch from now()))::bigint || '.' || gen_random_uuid();
begin
  if public.board_top(climb_start.board) is null then raise exception 'No such board.'; end if;
  return words || '.' || public.sign_ticket(words);
end $$;

-- The ten best on a board, and the place of the player who asks. Of two climbs that are as good, the first one stays on top
create or replace function public.leaderboard(board text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'board', leaderboard.board,
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('name', t.name, 'metres', t.metres, 'seconds', t.seconds, 'you', t.player is not distinct from auth.uid()) order by t.score desc, t.at)
      from (
        select p.name, c.metres, c.seconds, c.score, c.at, c.player from public.climbs c join public.players p on p.id = c.player
        where c.board = leaderboard.board and not p.removed order by c.score desc, c.at limit 10
      ) t), '[]'),
    'you', (
      select jsonb_build_object('name', p.name, 'metres', c.metres, 'seconds', c.seconds, 'place', 1 + (
        select count(*) from public.climbs o join public.players q on q.id = o.player
        where o.board = c.board and not q.removed and (o.score > c.score or (o.score = c.score and o.at < c.at))))
      from public.climbs c join public.players p on p.id = c.player
      where c.board = leaderboard.board and c.player = auth.uid() and not p.removed))
$$;

-- A climb, for a player who is on the leaderboard or wants to be. Only the best one on each board is kept.
-- "seconds" is how long it took, for who got to the top of El Capitan. The answer is the new board
create or replace function public.climb_add(ticket text, metres integer, name text, seconds integer default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me constant uuid := auth.uid();
  part constant text[] := string_to_array(coalesce(climb_add.ticket, ''), '.');
  climbed constant text := part[1];   -- the board
  passed double precision;   -- seconds since the start
  clean constant text := btrim(left(btrim(regexp_replace(regexp_replace(normalize(coalesce(climb_add.name, ''), NFKC), '[^[:alnum:] .''!-]', '', 'g'), '\s+', ' ', 'g')), 12));
begin
  if me is null then raise exception 'No account.'; end if;
  if clean = '' then raise exception 'Type a name first.'; end if;
  if public.rude_name(clean) then raise exception 'Please choose another name.'; end if;
  if exists (select 1 from public.players p where p.id = me and p.removed) then raise exception 'You were removed from the leaderboard.'; end if;
  if cardinality(part) <> 4 or public.sign_ticket(array_to_string(part[1:3], '.')) is distinct from part[4] then raise exception 'That climb is not possible.'; end if;
  passed := extract(epoch from now()) - part[2]::bigint;
  if passed > 86400 then raise exception 'This climb is too long ago.'; end if;
  if exists (select 1 from public.climbs c where c.ticket = part[3] and c.player <> me) then raise exception 'This climb is on the leaderboard already.'; end if;
  -- 30 metres may be there at once, for a trampoline and a slow connection. After that 4 every second, much faster than anyone can climb
  if climb_add.metres is null or climb_add.metres < 1 or climb_add.metres > public.board_top(climbed) or climb_add.metres > 30 + 4 * passed then raise exception 'That climb is not possible.'; end if;
  -- A time is only for the top. It cannot be longer than the ticket is old, or shorter than the climb needs
  if climb_add.seconds is not null and (climbed <> 'cap' or climb_add.metres < 900 or climb_add.seconds > passed + 5 or climb_add.metres > 30 + 4 * climb_add.seconds) then raise exception 'That climb is not possible.'; end if;
  insert into public.players as p (id, name) values (me, clean) on conflict (id) do update set name = excluded.name where p.name <> excluded.name;
  insert into public.climbs as c (board, player, metres, seconds, ticket) values (climbed, me, climb_add.metres, climb_add.seconds, part[3])
    on conflict (board, player) do update set metres = excluded.metres, seconds = excluded.seconds, at = excluded.at, ticket = excluded.ticket where coalesce(1000000 - excluded.seconds, excluded.metres) > c.score;
  return public.leaderboard(climbed);
end $$;

-- Supabase lets everyone call a new function, so take that away first
revoke execute on function public.board_top(text), public.rude_name(text), public.sign_ticket(text), public.climb_start(text), public.climb_add(text, integer, text, integer), public.leaderboard(text) from public, anon, authenticated;
grant execute on function public.climb_add(text, integer, text, integer) to authenticated;
grant execute on function public.climb_start(text), public.leaderboard(text) to anon, authenticated;
