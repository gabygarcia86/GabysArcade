-- Snow Free 3D online leaderboard: one table, the game shows its top 10.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again: it updates the rules and keeps every score.
--
-- The website uses a public key, so the rules here decide what visitors can do:
-- they can read the board and add a score, but never edit or delete one.
--
-- Scores are calculated in the player's browser. The limits below reject impossible
-- scores and slow down floods, but they can't prove that a believable score was
-- honestly earned. That would need a server-side check, such as a Supabase Edge
-- Function that replays the run.

-- 1. The table ---------------------------------------------------------------
create table if not exists public.snow_free_3d_leaderboard (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  score bigint not null check (score >= 0),
  distance numeric not null default 0,
  tricks integer not null default 0,
  tokens integer not null default 0,
  created_at timestamptz not null default now(),
  constraint player_name_length check (char_length(player_name) between 3 and 16),
  constraint valid_distance check (distance >= 0),
  constraint valid_tricks check (tricks >= 0),
  constraint valid_tokens check (tokens >= 0)
);

-- Keeps the top 10 query fast as the table grows.
create index if not exists snow_free_3d_leaderboard_score_idx
  on public.snow_free_3d_leaderboard (score desc, created_at asc);

-- Used by the flood limit in step 3.
create index if not exists snow_free_3d_leaderboard_created_idx
  on public.snow_free_3d_leaderboard (created_at desc);

-- 2. What counts as a possible entry -------------------------------------------
-- The same nickname rules as js/leaderboard/leaderboard.js. Single spaces are allowed
-- between words. Look-alike digits are turned back into letters first. Harmless words
-- that contain a blocked one are allowed.
create or replace function public.snow_free_3d_name_ok(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select name ~ '^[A-Za-z0-9_-]+( [A-Za-z0-9_-]+)*$'
    and pg_catalog.char_length(name) between 3 and 16
    -- Spelled-out words ("s h i t", "sh it") are put back together first: a space goes
    -- when it is next to a single letter, or between two pieces of two letters.
    and pg_catalog.regexp_replace(
          pg_catalog.regexp_replace(
            pg_catalog.translate(pg_catalog.lower(name), '013457-_', 'oieast'),
            ' (?=[a-z0-9]?( |$))|(?<=(^| )[a-z0-9]?) |(?<=(^| )[a-z0-9]{2}) (?=[a-z0-9]{2}( |$))', '', 'g'),
          'grape|scrape|drape|peacock|cockpit|hancock|cockatoo', '', 'g')
        !~ 'fuck|shit|bitch|cunt|nigg|fagg|rape|nazi|hitler|porn|penis|vagina|whore|slut|dick|cock|pussy|asshole|bastard|retard|kkk|molest|pedo'
    -- These are also found when they are split over longer words. The others would then
    -- block harmless names such as "Push It".
    and pg_catalog.translate(pg_catalog.lower(name), '013457-_ ', 'oieast')
        !~ 'fuck|nigg|fagg|cunt|hitler|pussy|vagina|asshole|bastard|retard|molest'
$$;

alter table public.snow_free_3d_leaderboard
  drop constraint if exists snow_free_3d_player_name_allowed,
  drop constraint if exists snow_free_3d_distance_possible,
  drop constraint if exists snow_free_3d_tokens_possible,
  drop constraint if exists snow_free_3d_tricks_possible,
  drop constraint if exists snow_free_3d_score_possible;

-- "not valid" leaves rows that are already in the table alone. New rows are always checked.
alter table public.snow_free_3d_leaderboard
  add constraint snow_free_3d_player_name_allowed
    check (public.snow_free_3d_name_ok(player_name)) not valid,
  -- 500 km is more than three hours at top speed.
  add constraint snow_free_3d_distance_possible
    check (distance <= 500000) not valid,
  -- Never more than one token for each metre of mountain.
  add constraint snow_free_3d_tokens_possible
    check (tokens <= 20 + distance) not valid,
  -- A jump with a spin, a flip and a grab is 3 tricks and covers at least 15 m.
  add constraint snow_free_3d_tricks_possible
    check (tricks <= 6 + distance / 5) not valid,
  -- At least: 1 point a metre and 100 a token. At most: 500 a token, 20,000 a trick
  -- (a huge perfect one at the full x4 combo) and 40 a metre for close calls,
  -- smashed snowmen, big airs and outrunning Bigfoot.
  add constraint snow_free_3d_score_possible
    check (score >= distance + 100 * tokens
       and score <= 2000 + 40 * distance + 500 * tokens + 20000::bigint * tricks) not valid;

-- 3. Flood limit ----------------------------------------------------------------
-- At most 5 scores a minute for one nickname, and 60 a minute for everybody together.
-- No addresses or other personal data are stored for this.
create or replace function public.snow_free_3d_limit_scores()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.snow_free_3d_leaderboard
      where created_at > now() - interval '1 minute'
        and lower(player_name) = lower(new.player_name)) >= 5
  or (select count(*) from public.snow_free_3d_leaderboard
      where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Too many scores, slow down' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.snow_free_3d_limit_scores() from public, anon, authenticated;

drop trigger if exists snow_free_3d_limit_scores on public.snow_free_3d_leaderboard;
create trigger snow_free_3d_limit_scores
  before insert on public.snow_free_3d_leaderboard
  for each row execute function public.snow_free_3d_limit_scores();

-- 4. What visitors may do ---------------------------------------------------------
alter table public.snow_free_3d_leaderboard enable row level security;

-- Column-level grants stop visitors choosing their own id or date.
revoke all on table public.snow_free_3d_leaderboard from anon, authenticated;
grant select on table public.snow_free_3d_leaderboard to anon, authenticated;
grant insert (player_name, score, distance, tricks, tokens)
  on table public.snow_free_3d_leaderboard to anon, authenticated;
grant execute on function public.snow_free_3d_name_ok(text) to anon, authenticated;

drop policy if exists "snow_free_3d_public_read" on public.snow_free_3d_leaderboard;
create policy "snow_free_3d_public_read"
  on public.snow_free_3d_leaderboard
  for select to anon, authenticated
  using (true);

drop policy if exists "snow_free_3d_public_insert" on public.snow_free_3d_leaderboard;
create policy "snow_free_3d_public_insert"
  on public.snow_free_3d_leaderboard
  for insert to anon, authenticated
  with check (
    char_length(player_name) between 3 and 16
    and score >= 0 and distance >= 0 and tricks >= 0 and tokens >= 0
  );

-- Tells the API about the new table straight away.
notify pgrst, 'reload schema';

-- 5. Check that it worked -----------------------------------------------------------
-- This shows the current top 10. An empty result without an error is right at first.
select player_name, score, distance, tricks, tokens, created_at
from public.snow_free_3d_leaderboard
order by score desc, created_at asc
limit 10;

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, player_name, score, distance, tricks, tokens, created_at
--   from public.snow_free_3d_leaderboard order by created_at desc limit 50;
--
-- Remove one entry:
--   delete from public.snow_free_3d_leaderboard where id = '00000000-0000-0000-0000-000000000000';
--
-- Remove every entry of one player:
--   delete from public.snow_free_3d_leaderboard where lower(player_name) = lower('Name');
--
-- Wipe the whole board:
--   truncate table public.snow_free_3d_leaderboard;
