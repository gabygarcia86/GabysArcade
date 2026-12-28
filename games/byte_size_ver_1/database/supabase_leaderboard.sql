-- Byte Size Ver. 1.0 online leaderboard: one table, the game shows its top 10.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again: scores that are already there stay.
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the board and add a score, but never edit or delete one.
-- Scores are counted in the player's browser. The limits below reject impossible
-- entries, but they can't prove that a believable score was honestly earned.
--
-- Column meanings:
--   id                Made by the game, so sending the same score twice adds it only once.
--   worlds_completed  Bosses beaten (0-5).
--   levels_completed  Normal levels finished (0-25).
--   disks_collected   Floppy disks found (0-75).
--   evolution         byte, kilobyte, megabyte, gigabyte or terabyte.
--   play_seconds      Time spent in levels.

create table if not exists public.byte_size_scores (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  score integer not null,
  worlds_completed integer not null,
  levels_completed integer not null,
  disks_collected integer not null,
  evolution text not null,
  play_seconds integer not null,
  created_at timestamptz not null default now()
);

-- The same name rules as the game: look-alike digits count as letters, underscores are ignored.
create or replace function public.byte_size_name_ok(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select name ~ '^[A-Za-z0-9_]{3,16}$'
    and pg_catalog.regexp_replace(
          pg_catalog.translate(pg_catalog.replace(pg_catalog.lower(name), '_', ''), '013457', 'oieast'),
          'cockpit|peacock|cocktail|hancock|dickens|grape|drape|scrape|therapist|parapet', '', 'g')
        !~ 'fuck|shit|cunt|bitch|nigg|fagg|retard|whore|slut|rape|nazi|hitler|penis|vagina|pussy|dick|cock|porn|asshole|bastard|wank|twat|kkk'
$$;

-- Limits. Dropped and added again, so running this file updates them.
-- The highest possible score is 544,025 (node tools/max-score.mjs works it out from the levels).
alter table public.byte_size_scores
  drop constraint if exists byte_size_nickname_ok,
  drop constraint if exists byte_size_ranges,
  drop constraint if exists byte_size_progress_possible,
  drop constraint if exists byte_size_evolution_matches,
  drop constraint if exists byte_size_score_possible,
  drop constraint if exists byte_size_time_possible;
alter table public.byte_size_scores
  add constraint byte_size_nickname_ok check (public.byte_size_name_ok(nickname)),
  add constraint byte_size_ranges check (
    worlds_completed between 0 and 5 and levels_completed between 0 and 25
    and disks_collected between 0 and 75 and play_seconds between 1 and 8640000),
  -- A boss needs all five levels of its world. Disks can also come from the level being played.
  add constraint byte_size_progress_possible check (
    levels_completed >= worlds_completed * 5 and disks_collected <= (levels_completed + 6) * 3),
  -- One evolution for each of the first four bosses
  add constraint byte_size_evolution_matches check (
    evolution = (array['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'])[least(worlds_completed, 4) + 1]),
  add constraint byte_size_score_possible check (
    score between 1 and least(550000, 60000 + 24000 * levels_completed + 20000 * worlds_completed)),
  add constraint byte_size_time_possible check (play_seconds >= levels_completed * 8);

-- Keeps the top 10 query fast as the table grows.
create index if not exists byte_size_scores_rank_idx
  on public.byte_size_scores (score desc, created_at asc);
create index if not exists byte_size_scores_recent_idx
  on public.byte_size_scores (created_at desc);

-- Slows down floods: one score per name every 20 seconds, 30 scores a minute in total.
-- No addresses or other personal details are stored for this.
create or replace function public.byte_size_scores_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_at := pg_catalog.now();
  if exists (select 1 from public.byte_size_scores s where s.created_at > pg_catalog.now() - interval '20 seconds' and pg_catalog.lower(s.nickname) = pg_catalog.lower(new.nickname) and s.id <> new.id)
     or (select pg_catalog.count(*) from public.byte_size_scores s where s.created_at > pg_catalog.now() - interval '1 minute') >= 30 then
    raise exception 'too fast' using errcode = 'P0001';
  end if;
  return new;
end
$$;
revoke all on function public.byte_size_scores_guard() from public, anon, authenticated;
drop trigger if exists byte_size_scores_guard on public.byte_size_scores;
create trigger byte_size_scores_guard
  before insert on public.byte_size_scores
  for each row execute function public.byte_size_scores_guard();

alter table public.byte_size_scores enable row level security;

-- Column-level grants stop visitors from setting their own created_at.
revoke all on table public.byte_size_scores from anon, authenticated;
grant select (id, nickname, score, worlds_completed, levels_completed, disks_collected, evolution, play_seconds, created_at)
  on table public.byte_size_scores to anon, authenticated;
grant insert (id, nickname, score, worlds_completed, levels_completed, disks_collected, evolution, play_seconds)
  on table public.byte_size_scores to anon, authenticated;
grant execute on function public.byte_size_name_ok(text) to anon, authenticated;

drop policy if exists "Byte Size: anyone can read scores" on public.byte_size_scores;
create policy "Byte Size: anyone can read scores"
  on public.byte_size_scores for select to anon, authenticated using (true);

drop policy if exists "Byte Size: anyone can add a score" on public.byte_size_scores;
create policy "Byte Size: anyone can add a score"
  on public.byte_size_scores for insert to anon, authenticated with check (score > 0);

-- Tells the API about the new table straight away.
notify pgrst, 'reload schema';

-- The query the game runs for its top 10:
--   select nickname, score, worlds_completed, levels_completed, evolution, created_at
--   from public.byte_size_scores
--   order by score desc, created_at asc
--   limit 10;

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select * from public.byte_size_scores order by created_at desc limit 50;
--
-- Remove one entry:
--   delete from public.byte_size_scores where id = '00000000-0000-0000-0000-000000000000';
--
-- Wipe the whole board:
--   truncate table public.byte_size_scores;
