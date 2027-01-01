-- Touch Grass: the online leaderboards, one for each number of minutes (1 to 5).
-- Run the whole file in the Supabase dashboard: SQL Editor > New query > paste > Run. It is safe to run again.
-- Afterwards, deploy the Edge Function "touch-grass-score" (see README.md, "Set up the leaderboard").
--
-- Visitors may only read the board. Nobody can insert, change or delete a score from a browser: scores come in
-- through the Edge Function, which checks them and writes with a key that only exists on the server.

-- ---------------------------------------------------------------- The scores
create table if not exists public.touch_grass_leaderboard (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(nickname) between 1 and 16),
  duration_minutes integer not null check (duration_minutes in (1, 2, 3, 4, 5)),
  score integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index if not exists touch_grass_leaderboard_score_idx
  on public.touch_grass_leaderboard (duration_minutes, score desc, created_at asc);

-- The most a round can earn is 20 points a second (touching a golden tuft the whole time). If the numbers in
-- src/config.js change, change this line and the one in the Edge Function too.
alter table public.touch_grass_leaderboard drop constraint if exists touch_grass_leaderboard_possible;
alter table public.touch_grass_leaderboard add constraint touch_grass_leaderboard_possible
  check (score <= duration_minutes * 60 * 20);

-- No spaces at the ends, no invisible characters and nothing that could be read as HTML
alter table public.touch_grass_leaderboard drop constraint if exists touch_grass_leaderboard_clean_name;
alter table public.touch_grass_leaderboard add constraint touch_grass_leaderboard_clean_name
  check (nickname = btrim(nickname) and nickname !~ '[<>&"[:cntrl:]]');

alter table public.touch_grass_leaderboard enable row level security;

drop policy if exists "Anyone can read the Touch Grass leaderboard" on public.touch_grass_leaderboard;
create policy "Anyone can read the Touch Grass leaderboard"
  on public.touch_grass_leaderboard for select
  to anon, authenticated
  using (true);

-- There are no policies for insert, update and delete, so browsers can't do any of them. Belt and braces:
revoke all on public.touch_grass_leaderboard from anon, authenticated;
grant select on public.touch_grass_leaderboard to anon, authenticated;
grant all on public.touch_grass_leaderboard to service_role;

-- ---------------------------------------------------------------- Submissions: for limits and against duplicates
-- `sender` is a scrambled form of the address a score came from. It can be counted, but not turned back.
-- The Edge Function deletes rows after two days.
create table if not exists public.touch_grass_submissions (
  run_id uuid primary key, -- every round can be submitted once
  sender text not null,
  created_at timestamptz not null default now()
);
create index if not exists touch_grass_submissions_sender_idx
  on public.touch_grass_submissions (sender, created_at desc);
alter table public.touch_grass_submissions enable row level security; -- and no policies: only the server sees it
revoke all on public.touch_grass_submissions from anon, authenticated;
grant all on public.touch_grass_submissions to service_role;

-- ---------------------------------------------------------------- Check: both tables, row security on
select c.relname as table_name, c.relrowsecurity as row_security,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname like 'touch\_grass\_%' and c.relkind = 'r'
order by 1;
-- Expected: touch_grass_leaderboard  true  1
--           touch_grass_submissions  true  0

-- ---------------------------------------------------------------- Looking after the board (remove the -- to use one)
-- The newest scores:
-- select id, nickname, duration_minutes, score, created_at from public.touch_grass_leaderboard order by created_at desc limit 50;
-- Delete one score:
-- delete from public.touch_grass_leaderboard where id = 'paste-the-id-here';
-- Delete everything from one nickname:
-- delete from public.touch_grass_leaderboard where nickname = 'the nickname';
-- Empty one board (here the 1 minute board):
-- delete from public.touch_grass_leaderboard where duration_minutes = 1;
-- Empty all boards:
-- truncate public.touch_grass_leaderboard;
