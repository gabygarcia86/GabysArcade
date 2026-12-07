-- Break The Ice online leaderboard: the top 10 scores for Classic and for Time Attack.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again.
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the boards and add a score, but never edit or delete one.

create table if not exists public.break_the_ice_scores (
  id bigint generated always as identity primary key,
  nickname text not null,
  mode text not null,
  score integer not null,
  blocks smallint not null default 0,
  rounds smallint not null default 0,
  best_combo smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint nickname_length check (char_length(nickname) between 1 and 16),
  constraint nickname_trimmed check (nickname = btrim(nickname)),
  constraint nickname_printable check (nickname !~ '[[:cntrl:]]'),
  constraint mode_known check (mode in ('classic', 'time_attack')),
  constraint score_range check (score between 1 and 100000000),
  constraint blocks_range check (blocks between 0 and 5000),
  constraint rounds_range check (rounds between 0 and 500),
  constraint best_combo_range check (best_combo between 0 and 999)
);

-- Keeps each board's top 10 query fast as the table grows.
create index if not exists break_the_ice_scores_rank_idx
  on public.break_the_ice_scores (mode, score desc, created_at asc);

alter table public.break_the_ice_scores enable row level security;

-- Column-level grants stop visitors setting their own id or created_at.
revoke all on table public.break_the_ice_scores from anon, authenticated;
grant select (nickname, mode, score, blocks, rounds, best_combo, created_at) on table public.break_the_ice_scores to anon;
grant insert (nickname, mode, score, blocks, rounds, best_combo) on table public.break_the_ice_scores to anon;

drop policy if exists "Public can read scores" on public.break_the_ice_scores;
create policy "Public can read scores"
  on public.break_the_ice_scores
  for select to anon
  using (true);

drop policy if exists "Public can add scores" on public.break_the_ice_scores;
create policy "Public can add scores"
  on public.break_the_ice_scores
  for insert to anon
  with check (score > 0);

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, nickname, mode, score, blocks, rounds, best_combo, created_at
--   from public.break_the_ice_scores
--   order by created_at desc
--   limit 50;
--
-- Remove one entry:
--   delete from public.break_the_ice_scores where id = 123;
--
-- Wipe one board:
--   delete from public.break_the_ice_scores where mode = 'time_attack';
--
-- Wipe everything:
--   truncate table public.break_the_ice_scores restart identity;
