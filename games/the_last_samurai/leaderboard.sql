-- The Last Samurai: online top 10 leaderboard.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again.
--
-- Players submit their campaign score after a game over or after beating Lord Akuma
-- (chapter replays from Level Select can't be submitted; the game hides the form for them).
--
-- The website uses the publishable (anon) key, so these rules decide what visitors can do:
-- they can read the board and add a score only through submit_the_last_samurai_score below.
-- Nobody can edit or delete a score from the website. The function and the table checks reject
-- impossible entries and slow down floods of submissions, but scores are calculated in the
-- browser, so they can't prove that a believable score was honestly earned.
--
-- Column meanings:
--   player_name       Nickname, 1-16 characters.
--   score             Total campaign score.
--   completion_time   Play time in seconds.
--   levels_completed  Levels finished in the run (0-10).
--   enemies_defeated  Enemies defeated in the run.
--   victory           True when Lord Akuma was defeated (all 10 levels).

create extension if not exists pgcrypto;

create table if not exists public.the_last_samurai_scores (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  score bigint not null,
  completion_time integer not null,
  levels_completed smallint not null default 0,
  enemies_defeated integer not null default 0,
  victory boolean not null default false,
  created_at timestamptz not null default now(),
  constraint player_name_length check (char_length(player_name) between 1 and 16),
  constraint player_name_trimmed check (player_name = btrim(player_name)),
  constraint player_name_printable check (player_name !~ '[[:cntrl:]]'),
  constraint levels_range check (levels_completed between 0 and 10),
  constraint score_possible check (score between 0 and 120000::bigint * (levels_completed + 1)),
  constraint time_possible check (completion_time between 30 * levels_completed and 2000000),
  constraint enemies_possible check (enemies_defeated between 0 and 120 * (levels_completed + 1)),
  constraint victory_means_campaign check (not victory or levels_completed = 10)
);

-- Keeps the top 10 query fast as the table grows.
create index if not exists the_last_samurai_scores_rank_idx
  on public.the_last_samurai_scores (score desc, created_at asc, id asc);

-- Used by the flood check in the submit function.
create index if not exists the_last_samurai_scores_recent_idx
  on public.the_last_samurai_scores (created_at desc);

alter table public.the_last_samurai_scores enable row level security;

-- Visitors can read the board, and that's all they can do with the table directly.
revoke all on table public.the_last_samurai_scores from anon, authenticated;
grant select (id, player_name, score, completion_time, levels_completed, enemies_defeated, victory, created_at)
  on table public.the_last_samurai_scores to anon, authenticated;

drop policy if exists "Public can read scores" on public.the_last_samurai_scores;
create policy "Public can read scores"
  on public.the_last_samurai_scores
  for select to anon, authenticated
  using (true);

-- Make sure no older setup lets visitors insert directly.
drop policy if exists "Public can add scores" on public.the_last_samurai_scores;

-- The only way to add a score. It tidies the name, then lets the table checks reject
-- impossible values. To slow down spam, the same name can only submit once every
-- 30 seconds, and the board accepts at most 30 scores a minute.
-- Returns the new row's id and its rank so the game can show the player their placing.
create or replace function public.submit_the_last_samurai_score(
  p_player_name text,
  p_score bigint,
  p_completion_time integer,
  p_levels_completed integer,
  p_enemies_defeated integer,
  p_victory boolean
)
returns table (id uuid, rank bigint)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_name text := btrim(regexp_replace(coalesce(p_player_name, ''), '\s+', ' ', 'g'));
  v_recent integer;
  v_id uuid;
  v_score bigint;
  v_created timestamptz;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 16 then
    raise exception 'Name must be 1 to 16 characters' using errcode = '22023';
  end if;

  select count(*) into v_recent
  from public.the_last_samurai_scores s
  where s.player_name = v_name and s.created_at > now() - interval '30 seconds';
  if v_recent > 0 then
    raise exception 'Too many scores from this name, slow down' using errcode = 'P0001';
  end if;

  select count(*) into v_recent
  from public.the_last_samurai_scores s
  where s.created_at > now() - interval '1 minute';
  if v_recent >= 30 then
    raise exception 'Too many scores right now, slow down' using errcode = 'P0001';
  end if;

  insert into public.the_last_samurai_scores
    (player_name, score, completion_time, levels_completed, enemies_defeated, victory)
  values
    (v_name, p_score, coalesce(p_completion_time, 0), coalesce(p_levels_completed, 0),
     coalesce(p_enemies_defeated, 0), coalesce(p_victory, false))
  returning the_last_samurai_scores.id, the_last_samurai_scores.score, the_last_samurai_scores.created_at
  into v_id, v_score, v_created;

  return query
    select v_id, (
      select count(*) + 1
      from public.the_last_samurai_scores s
      where s.score > v_score or (s.score = v_score and s.created_at < v_created)
    )::bigint;
end;
$$;

revoke all on function public.submit_the_last_samurai_score(text, bigint, integer, integer, integer, boolean) from public;
grant execute on function public.submit_the_last_samurai_score(text, bigint, integer, integer, integer, boolean) to anon, authenticated;

-- Current rank of one submitted score, so players can look up their own entry later.
create or replace function public.the_last_samurai_rank(p_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select count(*) + 1
    from public.the_last_samurai_scores s
    where s.score > t.score or (s.score = t.score and s.created_at < t.created_at)
  )::bigint
  from public.the_last_samurai_scores t
  where t.id = p_id;
$$;

revoke all on function public.the_last_samurai_rank(uuid) from public;
grant execute on function public.the_last_samurai_rank(uuid) to anon, authenticated;

-- Tells the API about the new table and functions straight away.
notify pgrst, 'reload schema';

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, player_name, score, completion_time, levels_completed, victory, created_at
--   from public.the_last_samurai_scores
--   order by created_at desc
--   limit 50;
--
-- Remove one entry:
--   delete from public.the_last_samurai_scores where id = '00000000-0000-0000-0000-000000000000';
--
-- Wipe the board:
--   truncate table public.the_last_samurai_scores;
