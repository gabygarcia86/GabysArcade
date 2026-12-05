-- =====================================================================================
-- Super Mario Shuffle: online multiplayer schema for Supabase
--
-- Run this whole file once in the Supabase dashboard: SQL Editor -> New query -> paste
-- -> Run. It is safe to run again; every statement checks before creating.
--
-- Security model
--   * Browsers sign in anonymously (Supabase Auth) and only ever call the Edge Function
--     "super-mario-shuffle". The function holds the service-role key and is the only
--     thing that writes game data. It validates every action with the rules engine.
--   * The full secret match state (decks, both hands) lives in game_rooms.game_state,
--     which browsers cannot read at all.
--   * Each player gets a redacted copy of the match in game_views. RLS lets a player
--     read only their own row, so face-down cards and the opponent's hand never reach
--     the other browser.
--   * Room codes are stored only as keyed hashes (HMAC-SHA-256).
-- =====================================================================================

-- ------------------------------------------------------------------ tables
create table if not exists public.game_rooms (
  id               uuid primary key default gen_random_uuid(),
  room_code_hash   text not null,
  host_player_id   uuid not null,
  guest_player_id  uuid,
  status           text not null default 'waiting',
  current_round    integer not null default 0,
  current_turn     integer not null default 0,
  game_state       jsonb not null default '{}'::jsonb,
  state_version    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '30 minutes',
  constraint game_rooms_status_check   check (status in ('waiting', 'active', 'completed', 'cancelled')),
  constraint game_rooms_round_check    check (current_round between 0 and 6),
  constraint game_rooms_turn_check     check (current_turn >= 0),
  constraint game_rooms_version_check  check (state_version >= 0),
  constraint game_rooms_code_hash_hex  check (room_code_hash ~ '^[0-9a-f]{64}$'),
  constraint game_rooms_two_people     check (guest_player_id is null or guest_player_id <> host_player_id)
);

-- Public rooms are listed by host name in Join Game -> Public Games. Private rooms
-- (the default) can only be found with their code. Added after the first release, so
-- it's an ALTER that existing projects pick up when this file is run again.
alter table public.game_rooms add column if not exists is_public boolean not null default false;
create index if not exists game_rooms_public_waiting_idx
  on public.game_rooms (created_at desc) where is_public and status = 'waiting' and guest_player_id is null;

-- A code can only belong to one open room at a time.
create unique index if not exists game_rooms_open_code_idx
  on public.game_rooms (room_code_hash) where status in ('waiting', 'active');
create index if not exists game_rooms_host_idx   on public.game_rooms (host_player_id, created_at desc);
create index if not exists game_rooms_expiry_idx on public.game_rooms (status, expires_at);

create table if not exists public.game_players (
  id             uuid primary key default gen_random_uuid(),
  room_id        uuid not null references public.game_rooms (id) on delete cascade,
  player_id      uuid not null,
  player_number  integer not null,
  display_name   text not null default 'Player',
  connected      boolean not null default true,
  last_seen      timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  constraint game_players_number_check check (player_number in (1, 2)),       -- never more than two seats
  constraint game_players_name_check   check (char_length(display_name) between 1 and 16),
  constraint game_players_one_seat_each unique (room_id, player_id),         -- can't join the same room twice
  constraint game_players_seat_once     unique (room_id, player_number)      -- each seat filled once
);
create index if not exists game_players_player_idx on public.game_players (player_id, created_at desc);

create table if not exists public.game_actions (
  id                uuid primary key default gen_random_uuid(),
  room_id           uuid not null references public.game_rooms (id) on delete cascade,
  player_id         uuid not null,
  action_type       text not null,
  round_number      integer not null default 0,
  action_payload    jsonb not null default '{}'::jsonb,
  client_action_id  text,
  created_at        timestamptz not null default now(),
  constraint game_actions_type_check check (action_type in (
    'create', 'join', 'start', 'leave', 'rematch', 'claim',
    'movePowerUp', 'moveCharacter', 'endMoves', 'submit', 'reveal', 'choose', 'forfeit')),
  constraint game_actions_round_check check (round_number between 0 and 6)
);
create index if not exists game_actions_room_idx on public.game_actions (room_id, created_at);
-- The same client action can't be applied twice (retries after a network blip are safe).
create unique index if not exists game_actions_dedupe_idx
  on public.game_actions (room_id, player_id, client_action_id) where client_action_id is not null;

-- Each player's redacted view of the match. Browsers subscribe to their own row.
create table if not exists public.game_views (
  room_id        uuid not null references public.game_rooms (id) on delete cascade,
  player_id      uuid not null,
  player_number  integer not null check (player_number in (1, 2)),
  version        integer not null default 0,
  view           jsonb not null,
  updated_at     timestamptz not null default now(),
  primary key (room_id, player_id)
);
create index if not exists game_views_player_idx on public.game_views (player_id);

-- Failed and successful join attempts, for rate limiting code guessing.
create table if not exists public.game_join_attempts (
  id          bigint generated always as identity primary key,
  player_id   uuid,
  ip_hash     text,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index if not exists game_join_attempts_time_idx on public.game_join_attempts (created_at);

-- ------------------------------------------------------------------ integrity triggers
-- A player row must match the room's host (seat 1) or guest (seat 2), and closed rooms take no one.
create or replace function public.sms_check_player()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  select host_player_id, guest_player_id, status into r from public.game_rooms where id = new.room_id;
  if not found then raise exception 'room_not_found'; end if;
  if r.status in ('completed', 'cancelled') then raise exception 'room_closed'; end if;
  if (new.player_number = 1 and new.player_id is distinct from r.host_player_id)
     or (new.player_number = 2 and new.player_id is distinct from r.guest_player_id) then
    raise exception 'player_not_in_seat';
  end if;
  return new;
end $$;

drop trigger if exists game_players_check on public.game_players;
create trigger game_players_check before insert on public.game_players
  for each row execute function public.sms_check_player();

-- Actions must come from a member and fit the room's status:
-- completed or cancelled games accept no more game actions.
create or replace function public.sms_guard_action()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  select host_player_id, guest_player_id, status into r from public.game_rooms where id = new.room_id;
  if not found then raise exception 'room_not_found'; end if;
  if new.player_id is distinct from r.host_player_id and new.player_id is distinct from r.guest_player_id then
    raise exception 'not_in_room';
  end if;
  if r.status in ('completed', 'cancelled') and new.action_type not in ('rematch', 'leave') then
    raise exception 'room_closed';
  end if;
  if r.status = 'waiting' and new.action_type not in ('create', 'join', 'start', 'leave') then
    raise exception 'match_not_started';
  end if;
  if r.status = 'active' and new.action_type in ('create', 'join', 'start') then
    raise exception 'match_already_started';
  end if;
  return new;
end $$;

drop trigger if exists game_actions_guard on public.game_actions;
create trigger game_actions_guard before insert on public.game_actions
  for each row execute function public.sms_guard_action();

-- ------------------------------------------------------------------ commit (transaction-safe)
-- Called only by the Edge Function. Locks the room row, checks the version the function
-- read (optimistic concurrency), logs the action, saves the new state and refreshes both
-- players' views. All of it happens in one transaction or not at all.
create or replace function public.sms_commit(
  p_room            uuid,
  p_expected        integer,
  p_status          text,
  p_round           integer,
  p_turn            integer,
  p_state           jsonb,
  p_views           jsonb,
  p_action          jsonb,
  p_expires_minutes integer
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_version integer;
  v jsonb;
begin
  select state_version into v_version from public.game_rooms where id = p_room for update;
  if not found then raise exception 'room_not_found' using errcode = 'P0002'; end if;
  if v_version <> p_expected then raise exception 'version_conflict' using errcode = '40001'; end if;

  if p_action is not null then
    insert into public.game_actions (room_id, player_id, action_type, round_number, action_payload, client_action_id)
    values (
      p_room,
      (p_action ->> 'player_id')::uuid,
      p_action ->> 'action_type',
      coalesce((p_action ->> 'round_number')::integer, 0),
      coalesce(p_action -> 'payload', '{}'::jsonb),
      nullif(p_action ->> 'client_action_id', '')
    );
  end if;

  update public.game_rooms
     set status        = p_status,
         current_round = p_round,
         current_turn  = p_turn,
         game_state    = p_state,
         state_version = v_version + 1,
         updated_at    = now(),
         expires_at    = now() + make_interval(mins => p_expires_minutes)
   where id = p_room;

  for v in select * from jsonb_array_elements(coalesce(p_views, '[]'::jsonb)) loop
    insert into public.game_views (room_id, player_id, player_number, version, view, updated_at)
    values (p_room, (v ->> 'player_id')::uuid, (v ->> 'player_number')::integer, v_version + 1, v -> 'view', now())
    on conflict (room_id, player_id) do update
      set view = excluded.view, version = excluded.version, player_number = excluded.player_number, updated_at = now();
  end loop;

  return v_version + 1;
end $$;

revoke all on function public.sms_commit(uuid, integer, text, integer, integer, jsonb, jsonb, jsonb, integer) from public, anon, authenticated;
grant execute on function public.sms_commit(uuid, integer, text, integer, integer, jsonb, jsonb, jsonb, integer) to service_role;

-- Browsers call this every few seconds while in a room so the server knows who is still there.
create or replace function public.sms_heartbeat(p_room uuid)
returns void language sql security definer set search_path = public as $$
  update public.game_players
     set last_seen = now(), connected = true
   where room_id = p_room and player_id = auth.uid();
$$;
revoke all on function public.sms_heartbeat(uuid) from public, anon;
grant execute on function public.sms_heartbeat(uuid) to authenticated;

-- Optional housekeeping: deletes finished rooms after 7 days and old join attempts.
-- Schedule it with pg_cron (Database -> Cron) or run it by hand now and then.
create or replace function public.sms_cleanup()
returns void language sql security definer set search_path = public as $$
  update public.game_rooms set status = 'cancelled'
   where status in ('waiting', 'active') and expires_at < now();
  delete from public.game_rooms where updated_at < now() - interval '7 days';
  delete from public.game_join_attempts where created_at < now() - interval '1 day';
$$;
revoke all on function public.sms_cleanup() from public, anon, authenticated;

-- ------------------------------------------------------------------ row level security
alter table public.game_rooms          enable row level security;
alter table public.game_players        enable row level security;
alter table public.game_actions        enable row level security;
alter table public.game_views          enable row level security;
alter table public.game_join_attempts  enable row level security;

-- Browsers never read or write rooms, actions or join attempts directly.
revoke all on public.game_rooms, public.game_actions, public.game_join_attempts from anon, authenticated;
-- They may only read their own seat and their own view.
revoke all on public.game_players, public.game_views from anon, authenticated;
grant select on public.game_players, public.game_views to authenticated;

drop policy if exists "Players read their own seat" on public.game_players;
create policy "Players read their own seat" on public.game_players
  for select to authenticated using (player_id = (select auth.uid()));

drop policy if exists "Players read their own view" on public.game_views;
create policy "Players read their own view" on public.game_views
  for select to authenticated using (player_id = (select auth.uid()));

-- ------------------------------------------------------------------ realtime
-- Pushes each player's view row to their browser as soon as it changes (RLS applies).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_views'
  ) then
    alter publication supabase_realtime add table public.game_views;
  end if;
end $$;

-- Private presence channel "sms-room:<room id>" shows whether the opponent is online.
-- Only the two players in that room can join it.
drop policy if exists "Super Mario Shuffle room members receive" on realtime.messages;
create policy "Super Mario Shuffle room members receive" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension in ('presence', 'broadcast')
    and (select realtime.topic()) like 'sms-room:%'
    and exists (
      select 1 from public.game_players gp
       where gp.player_id = (select auth.uid())
         and 'sms-room:' || gp.room_id::text = (select realtime.topic())
    )
  );

drop policy if exists "Super Mario Shuffle room members send" on realtime.messages;
create policy "Super Mario Shuffle room members send" on realtime.messages
  for insert to authenticated with check (
    realtime.messages.extension in ('presence', 'broadcast')
    and (select realtime.topic()) like 'sms-room:%'
    and exists (
      select 1 from public.game_players gp
       where gp.player_id = (select auth.uid())
         and 'sms-room:' || gp.room_id::text = (select realtime.topic())
    )
  );
