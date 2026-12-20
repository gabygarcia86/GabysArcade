-- The Office Escape: the global leaderboard. The game shows its top 10.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It's safe to run again, and it doesn't touch any other game's tables.
--
-- Who can do what:
--   Visitors can read the board. They can't add, change or delete anything.
--   Scores are added by the Edge Function submit-office-score, which checks them first.
--   The limits below are the second check. Times are measured in the player's browser, so
--   these rules stop impossible entries but can't prove that a believable one is honest.
--
-- supabase/migrations/001_create_office_escape_leaderboard.sql is a copy of this file for
-- the Supabase CLI. Change both together (the tests compare them).

create table if not exists public.office_escape_leaderboard (
  id uuid primary key default gen_random_uuid(),
  -- One entry per run, so a double click or a retry can't submit it twice.
  run_id uuid not null unique,
  player_name text not null,
  elapsed_ms integer not null,
  collectibles_found integer not null,
  collectibles_total integer not null,
  world_seed text not null,
  game_version text not null default '1.0.0',
  created_at timestamptz not null default now()
);

-- The rules, added separately so that running this file again also updates them.
alter table public.office_escape_leaderboard
  drop constraint if exists office_escape_name_ok,
  drop constraint if exists office_escape_time_ok,
  drop constraint if exists office_escape_collectibles_ok,
  drop constraint if exists office_escape_seed_ok,
  drop constraint if exists office_escape_version_ok;
alter table public.office_escape_leaderboard
  add constraint office_escape_name_ok check (
    player_name = btrim(player_name)
    and char_length(player_name) between 1 and 18
    and player_name !~ '[[:cntrl:]]'
  ),
  -- No building can be crossed in under 30 seconds. The longest run counted is a day.
  add constraint office_escape_time_ok check (elapsed_ms between 30000 and 86400000),
  -- A building holds about 15 to 30 collectibles.
  add constraint office_escape_collectibles_ok check (
    collectibles_total between 1 and 60
    and collectibles_found between 0 and collectibles_total
  ),
  add constraint office_escape_seed_ok check (world_seed ~ '^[A-Za-z0-9-]{1,32}$'),
  add constraint office_escape_version_ok check (game_version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$');

-- Keeps the top 10 query fast: fastest first, then most collectibles, then earliest.
create index if not exists idx_office_escape_leaderboard_ranking
  on public.office_escape_leaderboard (elapsed_ms asc, collectibles_found desc, created_at asc);

alter table public.office_escape_leaderboard enable row level security;

drop policy if exists "Public can read office escape leaderboard" on public.office_escape_leaderboard;
create policy "Public can read office escape leaderboard"
  on public.office_escape_leaderboard
  for select to anon, authenticated
  using (true);

-- Browsers may only read. The Edge Function, which has the secret key, adds the scores.
revoke all on table public.office_escape_leaderboard from anon, authenticated;
grant select on table public.office_escape_leaderboard to anon, authenticated;
grant select, insert on table public.office_escape_leaderboard to service_role;

-- Who submitted recently, so the function can slow down anyone who floods the board.
-- It stores a scrambled form of the address (an HMAC), never the address itself, and the
-- function deletes rows after two days. No policy: only the function can see this table.
create table if not exists public.office_escape_submissions (
  id bigint generated always as identity primary key,
  sender text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_office_escape_submissions_sender
  on public.office_escape_submissions (sender, created_at desc);
alter table public.office_escape_submissions enable row level security;
revoke all on table public.office_escape_submissions from anon, authenticated;
grant select, insert, delete on table public.office_escape_submissions to service_role;

-- Tells the API about the new tables straight away.
notify pgrst, 'reload schema';

-- Maintenance. These are examples, so leave them commented out and run them one at a time
-- when you need them.
--
-- See the newest entries, with the id needed to remove one:
--   select id, player_name, elapsed_ms, collectibles_found, collectibles_total, world_seed, created_at
--   from public.office_escape_leaderboard
--   order by created_at desc
--   limit 50;
--
-- See the board as the game shows it:
--   select player_name, elapsed_ms, collectibles_found, collectibles_total
--   from public.office_escape_leaderboard
--   order by elapsed_ms asc, collectibles_found desc, created_at asc
--   limit 10;
--
-- Delete one entry:
--   delete from public.office_escape_leaderboard where id = 'paste-the-id-here';
--
-- Delete everything by one name:
--   delete from public.office_escape_leaderboard where player_name = 'NAME';
--
-- Clear the whole board. This can't be undone:
--   truncate table public.office_escape_leaderboard;
