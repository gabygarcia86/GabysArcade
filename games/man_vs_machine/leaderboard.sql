-- Man VS Machines online leaderboards: a top 10 for Arcade mode and a top 10 for Endless mode.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again.
--
-- Both boards live in one table; the mode column says which board a score belongs to.
-- Players can submit after a game over or after beating the campaign. Stage Select
-- practice runs can't be submitted (the game hides the form for them).
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the boards, and add a score only through the
-- submit_man_vs_machine_score function below. Nobody can edit or delete a score from
-- the website. The function and the table checks reject impossible entries and slow
-- down floods of submissions, but scores are calculated in the browser, so they can't
-- prove that a believable score was honestly earned.
--
-- Column meanings:
--   mode          'arcade' or 'endless'.
--   score         Final score of the run.
--   level         Level reached (Arcade 1-100, Endless has no cap).
--   kills         Robots destroyed in the run.
--   bosses        Bosses defeated in the run (one every 10 levels).
--   time_seconds  Time survived, in seconds.
--   victory       True when the Arcade campaign was beaten (level 100, all 10 bosses).

create table if not exists public.man_vs_machine_scores (
  id bigint generated always as identity primary key,
  nickname text not null,
  mode text not null,
  score bigint not null,
  level integer not null,
  kills integer not null default 0,
  bosses smallint not null default 0,
  time_seconds integer not null default 0,
  victory boolean not null default false,
  created_at timestamptz not null default now(),
  constraint nickname_length check (char_length(nickname) between 1 and 16),
  constraint nickname_trimmed check (nickname = btrim(nickname)),
  constraint nickname_printable check (nickname !~ '[[:cntrl:]]'),
  constraint mode_known check (mode in ('arcade', 'endless')),
  constraint level_range check (level between 1 and 10000 and (mode = 'endless' or level <= 100)),
  constraint bosses_possible check (bosses between 0 and level / 10),
  constraint kills_possible check (kills between 0 and level * 400),
  constraint time_possible check (time_seconds between (level - 1) * 3 and 10000000),
  constraint score_possible check (score between 0 and 500000::bigint * level),
  constraint victory_means_campaign check (not victory or (mode = 'arcade' and level = 100 and bosses = 10))
);

-- Keeps each board's top 10 query fast as the table grows.
create index if not exists man_vs_machine_scores_rank_idx
  on public.man_vs_machine_scores (mode, score desc, created_at asc, id asc);

-- Used by the flood check in the submit function.
create index if not exists man_vs_machine_scores_recent_idx
  on public.man_vs_machine_scores (created_at desc);

alter table public.man_vs_machine_scores enable row level security;

-- Visitors can read the boards, and that's all they can do with the table directly.
-- id and created_at are readable only so that tied scores sort consistently.
revoke all on table public.man_vs_machine_scores from anon, authenticated;
grant select (id, nickname, mode, score, level, kills, bosses, time_seconds, victory, created_at)
  on table public.man_vs_machine_scores to anon, authenticated;

drop policy if exists "Public can read scores" on public.man_vs_machine_scores;
create policy "Public can read scores"
  on public.man_vs_machine_scores
  for select to anon, authenticated
  using (true);

-- Make sure no older setup lets visitors insert directly.
drop policy if exists "Public can add scores" on public.man_vs_machine_scores;

-- The only way to add a score. It tidies the name, then lets the table checks reject
-- impossible values. To slow down spam, the same name can only submit once every
-- 30 seconds, and the boards accept at most 30 scores a minute between them.
create or replace function public.submit_man_vs_machine_score(
  p_nickname text,
  p_mode text,
  p_score bigint,
  p_level integer,
  p_kills integer,
  p_bosses integer,
  p_time_seconds integer,
  p_victory boolean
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
  from public.man_vs_machine_scores
  where nickname = v_name and created_at > now() - interval '30 seconds';
  if v_recent > 0 then
    raise exception 'Too many scores from this name, slow down' using errcode = 'P0001';
  end if;

  select count(*) into v_recent
  from public.man_vs_machine_scores
  where created_at > now() - interval '1 minute';
  if v_recent >= 30 then
    raise exception 'Too many scores right now, slow down' using errcode = 'P0001';
  end if;

  insert into public.man_vs_machine_scores
    (nickname, mode, score, level, kills, bosses, time_seconds, victory)
  values
    (v_name, p_mode, p_score, p_level, coalesce(p_kills, 0), coalesce(p_bosses, 0),
     coalesce(p_time_seconds, 0), coalesce(p_victory, false));
end;
$$;

revoke all on function public.submit_man_vs_machine_score(text, text, bigint, integer, integer, integer, integer, boolean) from public;
grant execute on function public.submit_man_vs_machine_score(text, text, bigint, integer, integer, integer, integer, boolean) to anon, authenticated;

-- Tells the API about the new table and function straight away.
notify pgrst, 'reload schema';

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, nickname, mode, score, level, kills, bosses, time_seconds, victory, created_at
--   from public.man_vs_machine_scores
--   order by created_at desc
--   limit 50;
--
-- Remove one entry:
--   delete from public.man_vs_machine_scores where id = 123;
--
-- Wipe one board:
--   delete from public.man_vs_machine_scores where mode = 'endless';
--
-- Wipe both boards:
--   truncate table public.man_vs_machine_scores restart identity;
