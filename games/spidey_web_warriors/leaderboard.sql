-- Spidey : Web Warriors online leaderboard: the top 10 campaign scores.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again.
--
-- A campaign score is the best score from each level the player has played (each
-- capped at 150,000). A game over also adds the points from the run that just ended
-- (also capped at 150,000).
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the board, and add a score only through the
-- submit_spidey_web_warriors_score function below. Nobody can edit or delete a score
-- from the website. The function and the table checks reject impossible entries and
-- slow down floods of submissions, but scores are calculated in the browser, so they
-- can't prove that a believable score was honestly earned.
--
-- Column meanings:
--   score           Campaign score.
--   levels_cleared  Story levels cleared (0-20).
--   symbols         Spider symbols found (3 per level, 60 in all).
--   spidey_level    Spidey's character level (1-30).
--   outfit          The suit the player was wearing (0-19). Suit N unlocks after level N.
--   finished        True when the whole campaign has been completed.

create table if not exists public.spidey_web_warriors_scores (
  id bigint generated always as identity primary key,
  nickname text not null,
  score integer not null,
  levels_cleared smallint not null,
  symbols smallint not null,
  spidey_level smallint not null,
  outfit smallint not null default 0,
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  constraint nickname_length check (char_length(nickname) between 1 and 16),
  constraint nickname_trimmed check (nickname = btrim(nickname)),
  constraint nickname_printable check (nickname !~ '[[:cntrl:]]'),
  constraint levels_cleared_range check (levels_cleared between 0 and 20),
  -- symbols are saved the moment they're found, so the level in progress can add 3 more
  constraint symbols_range check (symbols between 0 and least(60, 3 * (levels_cleared + 1))),
  constraint spidey_level_range check (spidey_level between 1 and 30),
  constraint outfit_unlocked check (outfit between 0 and 19 and outfit <= levels_cleared),
  constraint finished_means_all_levels check (not finished or levels_cleared = 20),
  constraint score_possible check (score between 1 and 150000 * (levels_cleared + 1))
);

-- Keeps the top 10 query fast as the table grows.
create index if not exists spidey_web_warriors_scores_rank_idx
  on public.spidey_web_warriors_scores (score desc, created_at asc, id asc);

-- Used by the flood check in the submit function.
create index if not exists spidey_web_warriors_scores_recent_idx
  on public.spidey_web_warriors_scores (created_at desc);

alter table public.spidey_web_warriors_scores enable row level security;

-- Visitors can read the board, and that's all they can do with the table directly.
-- id and created_at are readable only so that tied scores sort consistently.
revoke all on table public.spidey_web_warriors_scores from anon, authenticated;
grant select (id, nickname, score, levels_cleared, symbols, spidey_level, outfit, finished, created_at)
  on table public.spidey_web_warriors_scores to anon, authenticated;

drop policy if exists "Public can read scores" on public.spidey_web_warriors_scores;
create policy "Public can read scores"
  on public.spidey_web_warriors_scores
  for select to anon, authenticated
  using (true);

-- Older setups might have let visitors insert directly. Make sure they can't.
drop policy if exists "Public can add scores" on public.spidey_web_warriors_scores;

-- The only way to add a score. It tidies the name, then lets the table checks reject
-- impossible values. To slow down spam, the same name can only submit once every
-- 30 seconds, and the whole board accepts at most 30 scores a minute.
create or replace function public.submit_spidey_web_warriors_score(
  p_nickname text,
  p_score integer,
  p_levels_cleared integer,
  p_symbols integer,
  p_spidey_level integer,
  p_outfit integer,
  p_finished boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  v_recent integer;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 16 then
    raise exception 'Name must be 1 to 16 characters' using errcode = '22023';
  end if;

  select count(*) into v_recent
  from public.spidey_web_warriors_scores
  where nickname = v_name and created_at > now() - interval '30 seconds';
  if v_recent > 0 then
    raise exception 'Too many scores from this name, slow down' using errcode = 'P0001';
  end if;

  select count(*) into v_recent
  from public.spidey_web_warriors_scores
  where created_at > now() - interval '1 minute';
  if v_recent >= 30 then
    raise exception 'Too many scores right now, slow down' using errcode = 'P0001';
  end if;

  insert into public.spidey_web_warriors_scores
    (nickname, score, levels_cleared, symbols, spidey_level, outfit, finished)
  values
    (v_name, p_score, p_levels_cleared, p_symbols, p_spidey_level, p_outfit, coalesce(p_finished, false));
end;
$$;

revoke all on function public.submit_spidey_web_warriors_score(text, integer, integer, integer, integer, integer, boolean) from public;
grant execute on function public.submit_spidey_web_warriors_score(text, integer, integer, integer, integer, integer, boolean) to anon, authenticated;

-- Tells the API about the new table and function straight away.
notify pgrst, 'reload schema';

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, nickname, score, levels_cleared, symbols, spidey_level, outfit, finished, created_at
--   from public.spidey_web_warriors_scores
--   order by created_at desc
--   limit 50;
--
-- Remove one entry:
--   delete from public.spidey_web_warriors_scores where id = 123;
--
-- Remove every entry above a score (check the list above first):
--   delete from public.spidey_web_warriors_scores where score > 2000000;
--
-- Wipe the whole board:
--   truncate table public.spidey_web_warriors_scores restart identity;
