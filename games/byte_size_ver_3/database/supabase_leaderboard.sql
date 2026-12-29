-- Byte Size Ver. 3.0 online leaderboard: one table and two functions. The game shows the top 10.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again: it keeps the scores that are already there.
--
-- The website uses the public (publishable) key, so these rules decide what visitors can do:
--   * read the board, directly or through byte_size_v3_top10()
--   * add a score, but only through byte_size_v3_submit_score(), which checks it first
-- They can't add rows directly, and can't change or delete anything.
--
-- Scores are calculated in the player's browser. The checks below refuse impossible scores and
-- rapid repeats, but they can't prove that a believable score was honestly earned.

-- ---------------------------------------------------------------- Table
create table if not exists public.byte_size_v3_leaderboard (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  score bigint not null,
  worlds_completed integer not null default 0,        -- bosses beaten, 0 to 5
  levels_completed integer not null default 0,        -- 25 levels and 5 bosses, 0 to 30
  bytes_collected integer not null default 0,
  floppy_disks_collected integer not null default 0,  -- 0 to 125
  completion_time integer not null default 0,         -- seconds spent playing, without pauses and menus
  created_at timestamptz not null default now()
);

-- The rules are added separately, so that running this file again updates them too
alter table public.byte_size_v3_leaderboard
  drop constraint if exists byte_size_v3_nickname_rule,
  drop constraint if exists byte_size_v3_score_range,
  drop constraint if exists byte_size_v3_progress_range,
  drop constraint if exists byte_size_v3_progress_possible,
  drop constraint if exists byte_size_v3_score_possible,
  drop constraint if exists byte_size_v3_time_possible;
alter table public.byte_size_v3_leaderboard
  add constraint byte_size_v3_nickname_rule check (nickname ~ '^[A-Za-z0-9 _-]{2,16}$' and nickname ~ '[A-Za-z0-9]' and nickname = btrim(nickname)),
  add constraint byte_size_v3_score_range check (score between 1 and 9999999),
  add constraint byte_size_v3_progress_range check (
    worlds_completed between 0 and 5 and levels_completed between 0 and 30
    and bytes_collected between 0 and 1000000 and floppy_disks_collected between 0 and 125),
  -- A world counts when its 5 levels and its boss are done, and only the next world is open after that
  add constraint byte_size_v3_progress_possible check (
    levels_completed between 6 * worlds_completed and least(30, 6 * worlds_completed + 5)
    and floppy_disks_collected <= least(125, 25 * (worlds_completed + 1))),
  -- A perfect level is worth about 20,000 points. Secret levels, the Matrix and the overworld come on top
  add constraint byte_size_v3_score_possible check (score <= 200000 + 40000 * (levels_completed + worlds_completed + 5)::bigint),
  add constraint byte_size_v3_time_possible check (completion_time between 10 * levels_completed and 10000000);

-- Keeps the top 10 fast as the table grows. Equal scores: the faster run wins, then the older one
create index if not exists byte_size_v3_leaderboard_rank_idx
  on public.byte_size_v3_leaderboard (score desc, completion_time asc, created_at asc, id asc);
-- Used by the "too fast" check
create index if not exists byte_size_v3_leaderboard_recent_idx
  on public.byte_size_v3_leaderboard (created_at desc);

-- ---------------------------------------------------------------- Who may do what
alter table public.byte_size_v3_leaderboard enable row level security;
revoke all on table public.byte_size_v3_leaderboard from public, anon, authenticated;
grant select on table public.byte_size_v3_leaderboard to anon, authenticated;
drop policy if exists "byte_size_v3 anyone can read the leaderboard" on public.byte_size_v3_leaderboard;
create policy "byte_size_v3 anyone can read the leaderboard"
  on public.byte_size_v3_leaderboard for select to anon, authenticated using (true);
-- There is no policy for insert, update or delete, so visitors can't do any of them

-- ---------------------------------------------------------------- Names
-- True when a nickname contains a blocked word. The game has the same lists in src/ui/leaderboard.js
create or replace function public.byte_size_v3_name_blocked(p_nickname text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  plain text := translate(lower(regexp_replace(p_nickname, '[ _-]', '', 'g')), '013457', 'oieast');
  word text;
begin
  foreach word in array array['cockpit','peacock','cocktail','hancock','dickens','grape','drape','scrape','therapist','parapet'] loop
    plain := replace(plain, word, '');
  end loop;
  foreach word in array array['fuck','shit','cunt','bitch','nigg','fagg','retard','whore','slut','rape','nazi','hitler','penis','vagina','pussy','dick','cock','porn','asshole','bastard','wank','twat','kkk'] loop
    if position(word in plain) > 0 then return true; end if;
  end loop;
  return false;
end $$;

-- ---------------------------------------------------------------- Reading the top 10
create or replace function public.byte_size_v3_top10()
returns table (rank bigint, id uuid, nickname text, score bigint, worlds_completed integer, completion_time integer, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select row_number() over (order by b.score desc, b.completion_time asc, b.created_at asc, b.id asc),
         b.id, b.nickname, b.score, b.worlds_completed, b.completion_time, b.created_at
  from public.byte_size_v3_leaderboard b
  order by b.score desc, b.completion_time asc, b.created_at asc, b.id asc
  limit 10;
$$;

-- ---------------------------------------------------------------- Adding a score
-- Checks the name, the numbers and the pace, then adds the score. Returns the id of the entry
create or replace function public.byte_size_v3_submit_score(
  p_nickname text, p_score bigint, p_worlds_completed integer, p_levels_completed integer,
  p_bytes_collected integer, p_floppy_disks_collected integer, p_completion_time integer)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_nickname, ''), ' {2,}', ' ', 'g'));
  v_id uuid;
begin
  if v_name !~ '^[A-Za-z0-9 _-]{2,16}$' or v_name !~ '[A-Za-z0-9]' then
    raise exception 'That name is not allowed: use 2 to 16 letters, numbers, spaces, - or _' using errcode = 'P0001';
  end if;
  if public.byte_size_v3_name_blocked(v_name) then
    raise exception 'That name is not allowed' using errcode = 'P0001';
  end if;
  if p_score is null or p_worlds_completed is null or p_levels_completed is null or p_bytes_collected is null
     or p_floppy_disks_collected is null or p_completion_time is null then
    raise exception 'Something is missing from that score' using errcode = 'P0001';
  end if;

  -- One submission at a time, so that two quick ones can't both pass the checks below
  perform pg_advisory_xact_lock(hashtext('byte_size_v3_leaderboard'));

  -- The same run sent twice (a double tap, or a retry after a lost connection) counts once
  select b.id into v_id from public.byte_size_v3_leaderboard b
  where lower(b.nickname) = lower(v_name) and b.score = p_score and b.completion_time = p_completion_time limit 1;
  if v_id is not null then return v_id; end if;

  if exists (select 1 from public.byte_size_v3_leaderboard b where lower(b.nickname) = lower(v_name) and b.created_at > now() - interval '20 seconds')
     or (select count(*) from public.byte_size_v3_leaderboard b where b.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are submitting too fast' using errcode = 'P0001';
  end if;

  -- The table's own rules refuse impossible numbers
  insert into public.byte_size_v3_leaderboard
    (nickname, score, worlds_completed, levels_completed, bytes_collected, floppy_disks_collected, completion_time)
  values
    (v_name, p_score, p_worlds_completed, p_levels_completed, p_bytes_collected, p_floppy_disks_collected, p_completion_time)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.byte_size_v3_name_blocked(text) from public, anon, authenticated;
revoke all on function public.byte_size_v3_top10() from public;
revoke all on function public.byte_size_v3_submit_score(text, bigint, integer, integer, integer, integer, integer) from public;
grant execute on function public.byte_size_v3_top10() to anon, authenticated;
grant execute on function public.byte_size_v3_submit_score(text, bigint, integer, integer, integer, integer, integer) to anon, authenticated;

-- Tells the API about the new table and functions straight away
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------- Maintenance
-- These are examples. Leave them commented out, and run them one at a time when you need them.
--
-- Check that it works (an empty board returns no rows, and no error):
--   select * from public.byte_size_v3_top10();
--
-- See the newest entries, with the id needed to remove one:
--   select id, nickname, score, worlds_completed, levels_completed, bytes_collected,
--          floppy_disks_collected, completion_time, created_at
--   from public.byte_size_v3_leaderboard order by created_at desc limit 50;
--
-- Remove one entry:
--   delete from public.byte_size_v3_leaderboard where id = '00000000-0000-0000-0000-000000000000';
--
-- Remove everything from one name:
--   delete from public.byte_size_v3_leaderboard where lower(nickname) = lower('Some Name');
--
-- Wipe the whole board:
--   truncate table public.byte_size_v3_leaderboard;
