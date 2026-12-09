-- Now Loading... online leaderboard: the top 10 for each board.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again.
--
-- Boards:
--   endless     Endless Mode runs
--   challenge   Challenge Mode runs (5 random games)
--   play_all    Play All runs (all 50 games in order)
--   game_01 ... game_50   best single-game scores, one board per mini-game
--
-- The website uses a public key, so these rules decide what visitors can do:
-- they can read the boards and add a score, but never edit or delete one.

create table if not exists public.now_loading_scores (
  id bigint generated always as identity primary key,
  nickname text not null,
  board text not null,
  score integer not null,
  games smallint not null default 0,
  streak smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint nickname_length check (char_length(nickname) between 1 and 16),
  constraint nickname_trimmed check (nickname = btrim(nickname)),
  constraint nickname_printable check (nickname !~ '[[:cntrl:]]'),
  constraint board_known check (board ~ '^(endless|challenge|play_all|game_(0[1-9]|[1-4][0-9]|50))$'),
  constraint score_range check (score between 1 and 5000000),
  constraint games_range check (games between 0 and 500),
  constraint streak_range check (streak between 0 and 500)
);

-- Keeps each board's top 10 query fast as the table grows.
create index if not exists now_loading_scores_rank_idx
  on public.now_loading_scores (board, score desc, created_at asc);

alter table public.now_loading_scores enable row level security;

-- Column-level grants stop visitors setting their own id or created_at.
revoke all on table public.now_loading_scores from anon, authenticated;
grant select (nickname, board, score, games, streak, created_at) on table public.now_loading_scores to anon;
grant insert (nickname, board, score, games, streak) on table public.now_loading_scores to anon;

drop policy if exists "Public can read scores" on public.now_loading_scores;
create policy "Public can read scores"
  on public.now_loading_scores
  for select to anon
  using (true);

drop policy if exists "Public can add scores" on public.now_loading_scores;
create policy "Public can add scores"
  on public.now_loading_scores
  for insert to anon
  with check (score > 0);

-- Maintenance. These are examples, so leave them commented out and run them
-- one at a time when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, nickname, board, score, games, streak, created_at
--   from public.now_loading_scores
--   order by created_at desc
--   limit 50;
--
-- See one board's top 10, as the game shows it:
--   select nickname, score, games, streak, created_at
--   from public.now_loading_scores
--   where board = 'endless'
--   order by score desc, created_at asc
--   limit 10;
--
-- Remove one entry:
--   delete from public.now_loading_scores where id = 123;
--
-- Wipe one board:
--   delete from public.now_loading_scores where board = 'challenge';
--
-- Wipe everything:
--   truncate table public.now_loading_scores restart identity;
