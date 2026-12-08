-- =============================================================================
-- RISE OF EMPIRES: Supabase schema (tables, security, progression, matchmaking)
--
-- Run this whole file once in the Supabase SQL Editor (Dashboard > SQL Editor >
-- New query > paste > Run), then run 20261207000100_rise_of_empires_seed_units.sql.
-- Both files are safe to run again after an update: they create what's missing and
-- replace functions and policies.
--
-- Every table and function starts with rise_of_empires_ because this Supabase
-- project is shared with other Gaby's Arcade games.
--
-- Security model
--   * Browsers use the publishable key. Row Level Security lets them READ only their
--     own rows (and the matches they play in). They can't insert, update or delete
--     any table directly.
--   * Players change their own profile (username, avatar) through the small
--     SECURITY DEFINER functions marked "player-callable" below.
--   * Everything that touches gold, unlocks, matches, dice or rewards runs in the
--     rise-of-empires Edge Function with the service role. The functions it calls are
--     granted to service_role only, so a browser can't call them.
--   * Gold can only change inside these functions, in one transaction, with the
--     player's profile row locked (FOR UPDATE): double-spends are impossible.
--   * Rewards: rise_of_empires_match_players.rewarded and
--     rise_of_empires_solo_matches.status make every match pay at most once.
--
-- Gold is fictional in-game currency: it has no real-world value, can't be bought,
-- withdrawn, exchanged or transferred, and no match ever costs real money.
-- =============================================================================

create extension if not exists citext;

-- ----------------------------------------------------------------------------- tables
-- Unit catalog (unlock prices and rules), filled by the seed file.
create table if not exists public.rise_of_empires_units (
  unit_id text primary key,
  name text not null,
  unit_class text not null,
  rarity text not null check (rarity in ('common','uncommon','rare','epic','legendary')),
  cost integer not null check (cost > 0),
  unlock_price integer not null check (unlock_price >= 0),
  unlock_level integer not null default 1,
  factions text[] not null,            -- '{all}' or faction ids
  starter boolean not null default false,
  starter_for text[] not null default '{}'
);

create table if not exists public.rise_of_empires_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext unique,
  display_name text not null default 'Commander',
  avatar_url text not null default 'crown',
  level integer not null default 1,
  experience integer not null default 0 check (experience >= 0),
  gold_balance integer not null default 300 check (gold_balance >= 0),
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  total_matches integer not null default 0,
  solo_wins integer not null default 0,
  solo_matches integer not null default 0,
  gold_earned integer not null default 0,
  highest_level integer not null default 1,
  kills integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rise_of_empires_player_units (
  id bigint generated always as identity primary key,
  player_id uuid not null references auth.users (id) on delete cascade,
  unit_id text not null references public.rise_of_empires_units (unit_id),
  faction_id text,                     -- set for faction-exclusive units
  unlocked_at timestamptz not null default now(),
  unlock_source text not null default 'purchase' check (unlock_source in ('purchase','starter','gift')),
  unique (player_id, unit_id)
);

create table if not exists public.rise_of_empires_player_factions (
  id bigint generated always as identity primary key,
  player_id uuid not null references auth.users (id) on delete cascade,
  faction_id text not null,
  faction_level integer not null default 1,
  experience integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  matches integer not null default 0,
  unlocked_at timestamptz not null default now(),
  unique (player_id, faction_id)
);

create table if not exists public.rise_of_empires_player_unit_stats (
  player_id uuid not null references auth.users (id) on delete cascade,
  unit_id text not null,
  uses integer not null default 0,
  primary key (player_id, unit_id)
);

create table if not exists public.rise_of_empires_matches (
  id uuid primary key default gen_random_uuid(),
  match_code text,
  match_type text not null check (match_type in ('public','private')),
  status text not null default 'lobby' check (status in ('lobby','deploy','battle','completed','cancelled')),
  player_one_id uuid not null references auth.users (id) on delete cascade,
  player_two_id uuid references auth.users (id) on delete set null,
  active_player_id uuid,
  winner_id uuid,
  map_id text not null default 'royal_courtyard',
  board_state jsonb,                   -- public battle state (null while armies are hidden)
  current_turn integer not null default 0,
  end_reason text,
  turn_deadline timestamptz,
  deploy_deadline timestamptz,
  draw_offer_by uuid,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create index if not exists rise_of_empires_matches_status on public.rise_of_empires_matches (status, match_type, created_at);
create index if not exists rise_of_empires_matches_completed on public.rise_of_empires_matches (completed_at) where status = 'completed';
create unique index if not exists rise_of_empires_matches_code on public.rise_of_empires_matches (match_code)
  where status = 'lobby' and match_code is not null;

create table if not exists public.rise_of_empires_match_players (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.rise_of_empires_matches (id) on delete cascade,
  player_id uuid not null references auth.users (id) on delete cascade,
  side smallint not null check (side in (0, 1)),
  display_name text not null default 'Commander',
  avatar_url text not null default 'crown',
  level integer not null default 1,
  faction_id text,
  army_configuration jsonb,
  lobby_ready boolean not null default false,
  deployment_ready boolean not null default false,
  last_seen timestamptz not null default now(),
  result text check (result in ('win','loss','draw')),
  reward_amount integer not null default 0,
  xp_awarded integer not null default 0,
  kills integer not null default 0,
  rewarded boolean not null default false,
  reward_note text,
  unique (match_id, player_id),
  unique (match_id, side)
);
create index if not exists rise_of_empires_match_players_player on public.rise_of_empires_match_players (player_id, match_id);

-- Authoritative engine state (includes hidden deployments). Service role only.
create table if not exists public.rise_of_empires_match_state (
  match_id uuid primary key references public.rise_of_empires_matches (id) on delete cascade,
  state jsonb not null,
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.rise_of_empires_matchmaking_queue (
  id bigint generated always as identity primary key,
  player_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null default 'Commander',
  selected_faction text not null,
  army jsonb not null,
  preferred_game_mode text not null default 'standard',
  status text not null default 'searching' check (status in ('searching','matched')),
  match_id uuid,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);

create table if not exists public.rise_of_empires_match_events (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.rise_of_empires_matches (id) on delete cascade,
  player_id uuid,
  turn_number integer not null default 0,
  event_type text not null,
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists rise_of_empires_match_events_match on public.rise_of_empires_match_events (match_id, id);

-- Single-player matches of signed-in players (rewards are paid only after the Edge
-- Function replays the whole match with the server's dice seed).
create table if not exists public.rise_of_empires_solo_matches (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references auth.users (id) on delete cascade,
  difficulty text not null check (difficulty in ('easy','normal','hard','expert')),
  faction_id text not null,
  opponent_faction text not null,
  map_id text not null,
  army jsonb not null,
  opponent_army jsonb not null,
  seed bigint not null,
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  result text check (result in ('win','loss','draw')),
  turns integer,
  reward_gold integer not null default 0,
  reward_xp integer not null default 0,
  reward_note text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists rise_of_empires_solo_player on public.rise_of_empires_solo_matches (player_id, started_at);

create table if not exists public.rise_of_empires_transactions (
  id bigint generated always as identity primary key,
  player_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('starting','reward','unlock')),
  amount integer not null,
  balance_after integer not null,
  note text,
  ref text,
  created_at timestamptz not null default now()
);
create index if not exists rise_of_empires_transactions_player on public.rise_of_empires_transactions (player_id, created_at);

-- ----------------------------------------------------------------------------- helpers
-- Mirrors src/data/progression.js levelForXp.
create or replace function public.rise_of_empires_level(p_xp integer)
returns integer language sql immutable as $$
  select least(99, 1 + floor(sqrt(greatest(0, p_xp) / 100.0))::integer);
$$;

create or replace function public.rise_of_empires_faction_level(p_xp integer)
returns integer language sql immutable as $$
  select least(20, 1 + floor(greatest(0, p_xp) / 250.0)::integer);
$$;

create or replace function public.rise_of_empires_ensure_profile(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if p_uid is null then raise exception 'ROE: Sign in first.'; end if;
  if exists (select 1 from rise_of_empires_profiles where id = p_uid) then return; end if;
  select left(coalesce(nullif(trim(raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(email, ''), '@', 1), 'Commander'), 20)
    into v_name from auth.users where id = p_uid;
  insert into rise_of_empires_profiles (id, display_name) values (p_uid, coalesce(nullif(v_name, ''), 'Commander'))
    on conflict (id) do nothing;
  if found then
    insert into rise_of_empires_transactions (player_id, kind, amount, balance_after, note)
      values (p_uid, 'starting', 300, 300, 'Starting gold');
  end if;
end;
$$;

-- Adds XP (and a level-up) to a profile row that the caller has already locked.
create or replace function public.rise_of_empires_add_progress(p_uid uuid, p_gold integer, p_xp integer, p_note text, p_ref text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_p rise_of_empires_profiles;
begin
  update rise_of_empires_profiles
     set gold_balance = gold_balance + greatest(0, p_gold),
         gold_earned = gold_earned + greatest(0, p_gold),
         experience = experience + greatest(0, p_xp),
         level = rise_of_empires_level(experience + greatest(0, p_xp)),
         highest_level = greatest(highest_level, rise_of_empires_level(experience + greatest(0, p_xp))),
         updated_at = now()
   where id = p_uid
   returning * into v_p;
  if p_gold > 0 then
    insert into rise_of_empires_transactions (player_id, kind, amount, balance_after, note, ref)
      values (p_uid, 'reward', p_gold, v_p.gold_balance, p_note, p_ref);
  end if;
  return jsonb_build_object('gold', v_p.gold_balance, 'xp', v_p.experience, 'level', v_p.level);
end;
$$;

create or replace function public.rise_of_empires_add_faction_progress(p_uid uuid, p_faction text, p_xp integer, p_result text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_faction is null then return; end if;
  insert into rise_of_empires_player_factions (player_id, faction_id) values (p_uid, p_faction)
    on conflict (player_id, faction_id) do nothing;
  update rise_of_empires_player_factions
     set experience = experience + greatest(0, p_xp),
         faction_level = rise_of_empires_faction_level(experience + greatest(0, p_xp)),
         matches = matches + 1,
         wins = wins + (p_result = 'win')::integer,
         losses = losses + (p_result = 'loss')::integer,
         draws = draws + (p_result = 'draw')::integer
   where player_id = p_uid and faction_id = p_faction;
end;
$$;

create or replace function public.rise_of_empires_count_units(p_uid uuid, p_army jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_unit text;
begin
  if p_army is null or jsonb_typeof(p_army) <> 'array' then return; end if;
  for v_unit in select value from jsonb_array_elements_text(p_army) limit 16 loop
    insert into rise_of_empires_player_unit_stats (player_id, unit_id, uses) values (p_uid, v_unit, 1)
      on conflict (player_id, unit_id) do update set uses = rise_of_empires_player_unit_stats.uses + 1;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------- player-callable
-- Everything the profile screen needs in one call (creates the profile on first use).
create or replace function public.rise_of_empires_get_profile()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_p rise_of_empires_profiles;
begin
  perform rise_of_empires_ensure_profile(v_uid);
  select * into v_p from rise_of_empires_profiles where id = v_uid;
  return to_jsonb(v_p) || jsonb_build_object(
    'units', coalesce((select jsonb_agg(unit_id order by unlocked_at) from rise_of_empires_player_units where player_id = v_uid), '[]'::jsonb),
    'factions', coalesce((select jsonb_object_agg(faction_id, jsonb_build_object('level', faction_level, 'xp', experience, 'wins', wins, 'losses', losses, 'draws', draws, 'matches', matches))
                            from rise_of_empires_player_factions where player_id = v_uid), '{}'::jsonb),
    'top_units', coalesce((select jsonb_agg(jsonb_build_object('unit', unit_id, 'uses', uses) order by uses desc)
                            from (select unit_id, uses from rise_of_empires_player_unit_stats where player_id = v_uid order by uses desc limit 5) t), '[]'::jsonb),
    'solo_today', (select count(*) from rise_of_empires_solo_matches where player_id = v_uid and status = 'completed' and reward_gold > 0 and completed_at > now() - interval '24 hours')
  );
end;
$$;

-- Usernames: 3-16 letters, numbers or underscores, unique (case-insensitive).
create or replace function public.rise_of_empires_set_username(p_username text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(coalesce(p_username, ''));
begin
  perform rise_of_empires_ensure_profile(v_uid);
  if v_name !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'ROE: Usernames use 3 to 16 letters, numbers or underscores.';
  end if;
  if exists (select 1 from rise_of_empires_profiles where username = v_name::citext and id <> v_uid) then
    raise exception 'ROE: That username is taken. Try another.';
  end if;
  update rise_of_empires_profiles set username = v_name, display_name = v_name, updated_at = now() where id = v_uid;
  return jsonb_build_object('username', v_name);
exception when unique_violation then
  raise exception 'ROE: That username is taken. Try another.';
end;
$$;

create or replace function public.rise_of_empires_set_avatar(p_avatar text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform rise_of_empires_ensure_profile(auth.uid());
  if p_avatar not in ('crown','helm','shield','sword','bow','dragon','skull','tree','hammer','sun','wolf','star') then
    raise exception 'ROE: Choose one of the listed avatars.';
  end if;
  update rise_of_empires_profiles set avatar_url = p_avatar, updated_at = now() where id = auth.uid();
  return jsonb_build_object('avatar_url', p_avatar);
end;
$$;

-- The caller's last matches (online and single player), newest first.
create or replace function public.rise_of_empires_my_history(p_limit integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_n integer := greatest(1, least(100, coalesce(p_limit, 30)));
begin
  return coalesce((
    select jsonb_agg(h order by (h ->> 'at') desc) from (
      (select jsonb_build_object(
          'kind', 'online', 'id', m.id, 'at', coalesce(m.completed_at, m.created_at), 'result', mp.result,
          'reason', m.end_reason, 'faction', mp.faction_id, 'map', m.map_id, 'turns', m.current_turn,
          'gold', mp.reward_amount, 'xp', mp.xp_awarded, 'kills', mp.kills, 'note', mp.reward_note,
          'opponent', op.display_name, 'opponent_faction', op.faction_id, 'type', m.match_type) as h
         from rise_of_empires_match_players mp
         join rise_of_empires_matches m on m.id = mp.match_id
         left join rise_of_empires_match_players op on op.match_id = mp.match_id and op.player_id <> mp.player_id
        where mp.player_id = v_uid and m.status = 'completed'
        order by m.completed_at desc limit v_n)
      union all
      (select jsonb_build_object(
          'kind', 'solo', 'id', s.id, 'at', s.completed_at, 'result', s.result, 'difficulty', s.difficulty,
          'faction', s.faction_id, 'opponent_faction', s.opponent_faction, 'map', s.map_id, 'turns', s.turns,
          'gold', s.reward_gold, 'xp', s.reward_xp, 'note', s.reward_note) as h
         from rise_of_empires_solo_matches s
        where s.player_id = v_uid and s.status = 'completed'
        order by s.completed_at desc limit v_n)
    ) x), '[]'::jsonb);
end;
$$;

-- Leaderboards from completed, server-validated online matches only.
--   p_board:  level | wins | win_rate | matches | faction
--   p_period: all | month | week
create or replace function public.rise_of_empires_leaderboard(p_board text, p_period text default 'all')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_since timestamptz;
begin
  v_since := case p_period when 'week' then now() - interval '7 days' when 'month' then now() - interval '30 days' else '-infinity'::timestamptz end;
  if p_board = 'level' then
    if p_period = 'all' then
      return coalesce((select jsonb_agg(r) from (
        select coalesce(p.username::text, p.display_name) as name, p.avatar_url as avatar, p.level, p.experience as value, p.wins, p.total_matches as matches
          from rise_of_empires_profiles p where p.total_matches > 0 or p.solo_matches > 0
         order by p.level desc, p.experience desc limit 50) r), '[]'::jsonb);
    end if;
    -- XP earned online in the period
    return coalesce((select jsonb_agg(r) from (
      select coalesce(p.username::text, p.display_name) as name, p.avatar_url as avatar, p.level, sum(mp.xp_awarded)::integer as value,
             count(*) filter (where mp.result = 'win')::integer as wins, count(*)::integer as matches
        from rise_of_empires_match_players mp
        join rise_of_empires_matches m on m.id = mp.match_id and m.status = 'completed' and m.completed_at >= v_since
        join rise_of_empires_profiles p on p.id = mp.player_id
       where mp.rewarded
       group by p.id order by value desc limit 50) r), '[]'::jsonb);
  elsif p_board in ('wins', 'win_rate', 'matches') then
    return coalesce((select jsonb_agg(r) from (
      select name, avatar, level, wins, matches,
             case p_board when 'wins' then wins when 'matches' then matches else round(100.0 * wins / greatest(1, matches))::integer end as value
        from (
          select coalesce(p.username::text, p.display_name) as name, p.avatar_url as avatar, p.level,
                 count(*) filter (where mp.result = 'win')::integer as wins, count(*)::integer as matches
            from rise_of_empires_match_players mp
            join rise_of_empires_matches m on m.id = mp.match_id and m.status = 'completed' and m.completed_at >= v_since
            join rise_of_empires_profiles p on p.id = mp.player_id
           where mp.result is not null
           group by p.id) s
       where p_board <> 'win_rate' or matches >= 5
       order by value desc, wins desc, matches asc limit 50) r), '[]'::jsonb);
  elsif p_board = 'faction' then
    return coalesce((select jsonb_agg(r) from (
      select mp.faction_id as faction, count(*)::integer as matches,
             count(*) filter (where mp.result = 'win')::integer as wins,
             round(100.0 * count(*) filter (where mp.result = 'win') / greatest(1, count(*)))::integer as value,
             (select coalesce(p.username::text, p.display_name) from rise_of_empires_match_players mp2
                join rise_of_empires_matches m2 on m2.id = mp2.match_id and m2.status = 'completed' and m2.completed_at >= v_since
                join rise_of_empires_profiles p on p.id = mp2.player_id
               where mp2.faction_id = mp.faction_id and mp2.result = 'win'
               group by p.id order by count(*) desc limit 1) as name
        from rise_of_empires_match_players mp
        join rise_of_empires_matches m on m.id = mp.match_id and m.status = 'completed' and m.completed_at >= v_since
       where mp.result is not null and mp.faction_id is not null
       group by mp.faction_id order by value desc, wins desc) r), '[]'::jsonb);
  end if;
  raise exception 'ROE: Unknown leaderboard.';
end;
$$;

-- ----------------------------------------------------------------------------- server only
create or replace function public.rise_of_empires_owned_units(p_uid uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(unit_id), '{}') from rise_of_empires_player_units where player_id = p_uid;
$$;

-- Unlocks a unit with gold. Price and level requirement come from the catalog.
create or replace function public.rise_of_empires_unlock_unit(p_uid uuid, p_unit text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_u rise_of_empires_units;
  v_p rise_of_empires_profiles;
begin
  perform rise_of_empires_ensure_profile(p_uid);
  select * into v_u from rise_of_empires_units where unit_id = p_unit;
  if not found then raise exception 'ROE: Unknown unit.'; end if;
  if v_u.starter then raise exception 'ROE: Every commander already has this unit.'; end if;
  select * into v_p from rise_of_empires_profiles where id = p_uid for update;
  if exists (select 1 from rise_of_empires_player_units where player_id = p_uid and unit_id = p_unit) then
    raise exception 'ROE: You already unlocked this unit.';
  end if;
  if v_p.level < v_u.unlock_level then raise exception 'ROE: Reach level % to unlock this unit.', v_u.unlock_level; end if;
  if v_p.gold_balance < v_u.unlock_price then raise exception 'ROE: Not enough gold.'; end if;
  update rise_of_empires_profiles set gold_balance = gold_balance - v_u.unlock_price, updated_at = now()
   where id = p_uid returning * into v_p;
  insert into rise_of_empires_player_units (player_id, unit_id, faction_id, unlock_source)
    values (p_uid, p_unit, case when array_length(v_u.factions, 1) = 1 and v_u.factions[1] <> 'all' then v_u.factions[1] end, 'purchase');
  insert into rise_of_empires_transactions (player_id, kind, amount, balance_after, note, ref)
    values (p_uid, 'unlock', -v_u.unlock_price, v_p.gold_balance, 'Unlocked ' || v_u.name, p_unit);
  return jsonb_build_object('gold', v_p.gold_balance, 'unit', p_unit);
end;
$$;

-- Removes the player from every queue and open lobby (before queueing or hosting again).
create or replace function public.rise_of_empires_leave_all(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from rise_of_empires_matchmaking_queue where player_id = p_uid;
  update rise_of_empires_matches set status = 'cancelled', end_reason = 'host_left', completed_at = now(), updated_at = now(), version = version + 1
   where player_one_id = p_uid and status = 'lobby';
  delete from rise_of_empires_match_players mp using rise_of_empires_matches m
   where mp.match_id = m.id and m.status = 'lobby' and mp.player_id = p_uid and m.player_two_id = p_uid;
  update rise_of_empires_matches set player_two_id = null, updated_at = now(), version = version + 1
   where player_two_id = p_uid and status = 'lobby';
  update rise_of_empires_match_players mp set lobby_ready = false
    from rise_of_empires_matches m where mp.match_id = m.id and m.status = 'lobby' and m.player_two_id is null;
end;
$$;

create or replace function public.rise_of_empires_cleanup()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from rise_of_empires_matchmaking_queue where seen_at < now() - interval '40 seconds';
  update rise_of_empires_matches m set status = 'cancelled', end_reason = 'expired', completed_at = now(), updated_at = now(), version = version + 1
   where status = 'lobby' and (created_at < now() - interval '45 minutes'
     or exists (select 1 from rise_of_empires_match_players mp where mp.match_id = m.id and mp.side = 0 and mp.last_seen < now() - interval '60 seconds'));
  -- a guest who went quiet leaves the lobby
  delete from rise_of_empires_match_players mp using rise_of_empires_matches m
   where mp.match_id = m.id and m.status = 'lobby' and mp.side = 1 and mp.last_seen < now() - interval '60 seconds';
  update rise_of_empires_matches m set player_two_id = null, updated_at = now(), version = version + 1
   where status = 'lobby' and player_two_id is not null
     and not exists (select 1 from rise_of_empires_match_players mp where mp.match_id = m.id and mp.side = 1);
  update rise_of_empires_matches set status = 'cancelled', end_reason = 'abandoned', completed_at = now(), updated_at = now(), version = version + 1
   where status in ('deploy','battle') and updated_at < now() - interval '2 hours';
  delete from rise_of_empires_matches where status = 'cancelled' and updated_at < now() - interval '3 days';
  update rise_of_empires_solo_matches set status = 'abandoned' where status = 'active' and started_at < now() - interval '6 hours';
end;
$$;

create or replace function public.rise_of_empires_new_code()
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  i integer;
begin
  for attempt in 1..30 loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alpha, 1 + floor(random() * length(v_alpha))::integer, 1);
    end loop;
    if not exists (select 1 from rise_of_empires_matches where match_code = v_code and status = 'lobby') then
      return v_code;
    end if;
  end loop;
  raise exception 'ROE: Couldn''t create a room code. Try again.';
end;
$$;

create or replace function public.rise_of_empires_player_card(p_uid uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', coalesce(username::text, display_name), 'avatar', avatar_url, 'level', level)
    from rise_of_empires_profiles where id = p_uid;
$$;

-- Hosts a private lobby and returns its id and six-character code.
create or replace function public.rise_of_empires_create_private(p_uid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_card jsonb;
  v_id uuid;
  v_code text;
begin
  perform rise_of_empires_ensure_profile(p_uid);
  perform pg_advisory_xact_lock(hashtext('rise_of_empires_lobby'));
  perform rise_of_empires_cleanup();
  perform rise_of_empires_leave_all(p_uid);
  if exists (select 1 from rise_of_empires_match_players mp join rise_of_empires_matches m on m.id = mp.match_id
              where mp.player_id = p_uid and m.status in ('deploy','battle')) then
    raise exception 'ROE: Finish or resign your current online match first.';
  end if;
  v_card := rise_of_empires_player_card(p_uid);
  v_code := rise_of_empires_new_code();
  insert into rise_of_empires_matches (match_code, match_type, player_one_id) values (v_code, 'private', p_uid) returning id into v_id;
  insert into rise_of_empires_match_players (match_id, player_id, side, display_name, avatar_url, level)
    values (v_id, p_uid, 0, v_card ->> 'name', v_card ->> 'avatar', (v_card ->> 'level')::integer);
  return jsonb_build_object('match_id', v_id, 'code', v_code);
end;
$$;

create or replace function public.rise_of_empires_join_private(p_uid uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_m rise_of_empires_matches;
  v_card jsonb;
begin
  perform rise_of_empires_ensure_profile(p_uid);
  perform pg_advisory_xact_lock(hashtext('rise_of_empires_lobby'));
  perform rise_of_empires_cleanup();
  select * into v_m from rise_of_empires_matches
   where match_code = upper(trim(coalesce(p_code, ''))) and status = 'lobby' and match_type = 'private' for update;
  if not found then raise exception 'ROE: No open room has that code. Check it and try again.'; end if;
  if v_m.player_one_id = p_uid then return jsonb_build_object('match_id', v_m.id, 'code', v_m.match_code); end if;
  if v_m.player_two_id is not null and v_m.player_two_id <> p_uid then raise exception 'ROE: That room is already full.'; end if;
  if exists (select 1 from rise_of_empires_match_players mp join rise_of_empires_matches m on m.id = mp.match_id
              where mp.player_id = p_uid and m.status in ('deploy','battle')) then
    raise exception 'ROE: Finish or resign your current online match first.';
  end if;
  delete from rise_of_empires_matchmaking_queue where player_id = p_uid;
  v_card := rise_of_empires_player_card(p_uid);
  update rise_of_empires_matches set player_two_id = p_uid, updated_at = now(), version = version + 1 where id = v_m.id;
  insert into rise_of_empires_match_players (match_id, player_id, side, display_name, avatar_url, level)
    values (v_m.id, p_uid, 1, v_card ->> 'name', v_card ->> 'avatar', (v_card ->> 'level')::integer)
    on conflict (match_id, player_id) do update set last_seen = now();
  return jsonb_build_object('match_id', v_m.id, 'code', v_m.match_code);
end;
$$;

-- Public matchmaking. Atomic (advisory lock): two searching players become exactly
-- one match. Returns the match id when paired, otherwise null (keep polling).
create or replace function public.rise_of_empires_enqueue(p_uid uuid, p_faction text, p_army jsonb, p_map text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_other rise_of_empires_matchmaking_queue;
  v_card jsonb;
  v_ocard jsonb;
  v_id uuid;
  v_me smallint;
begin
  perform rise_of_empires_ensure_profile(p_uid);
  perform pg_advisory_xact_lock(hashtext('rise_of_empires_lobby'));
  perform rise_of_empires_cleanup();
  perform rise_of_empires_leave_all(p_uid);
  if exists (select 1 from rise_of_empires_match_players mp join rise_of_empires_matches m on m.id = mp.match_id
              where mp.player_id = p_uid and m.status in ('deploy','battle')) then
    raise exception 'ROE: Finish or resign your current online match first.';
  end if;
  v_card := rise_of_empires_player_card(p_uid);
  select * into v_other from rise_of_empires_matchmaking_queue
   where player_id <> p_uid and status = 'searching' order by created_at limit 1 for update skip locked;
  if found then
    v_me := case when random() < 0.5 then 0 else 1 end;
    insert into rise_of_empires_matches (match_type, status, player_one_id, player_two_id, map_id, deploy_deadline, started_at)
      values ('public', 'deploy',
              case when v_me = 0 then p_uid else v_other.player_id end,
              case when v_me = 0 then v_other.player_id else p_uid end,
              p_map, now() + interval '200 seconds', now())
      returning id into v_id;
    v_ocard := rise_of_empires_player_card(v_other.player_id);
    insert into rise_of_empires_match_players (match_id, player_id, side, display_name, avatar_url, level, faction_id, army_configuration, lobby_ready)
      values (v_id, p_uid, v_me, v_card ->> 'name', v_card ->> 'avatar', (v_card ->> 'level')::integer, p_faction, p_army, true),
             (v_id, v_other.player_id, 1 - v_me, v_ocard ->> 'name', v_ocard ->> 'avatar', (v_ocard ->> 'level')::integer, v_other.selected_faction, v_other.army, true);
    update rise_of_empires_matchmaking_queue set status = 'matched', match_id = v_id where player_id = v_other.player_id;
    return jsonb_build_object('match_id', v_id);
  end if;
  insert into rise_of_empires_matchmaking_queue (player_id, display_name, selected_faction, army)
    values (p_uid, v_card ->> 'name', p_faction, p_army);
  return jsonb_build_object('match_id', null);
end;
$$;

create or replace function public.rise_of_empires_queue_status(p_uid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_q rise_of_empires_matchmaking_queue;
begin
  update rise_of_empires_matchmaking_queue set seen_at = now() where player_id = p_uid returning * into v_q;
  if not found then return jsonb_build_object('queued', false, 'match_id', null); end if;
  if v_q.match_id is not null then
    delete from rise_of_empires_matchmaking_queue where player_id = p_uid;
  end if;
  return jsonb_build_object('queued', true, 'match_id', v_q.match_id,
    'waiting', (select count(*) from rise_of_empires_matchmaking_queue where status = 'searching'),
    'since', v_q.created_at);
end;
$$;

-- Pays a finished online match. Idempotent: rewarded = true marks each player paid.
--   win 100 gold / 120 XP, loss 50 / 60, draw 50 / 80, +5 XP per enemy unit defeated.
--   Anti-farming: matches under 6 turns pay nothing; the same two players earn gold
--   from at most 5 matches against each other per 24 hours.
create or replace function public.rise_of_empires_award_match(p_match uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_m rise_of_empires_matches;
  v_mp rise_of_empires_match_players;
  v_opp uuid;
  v_gold integer;
  v_xp integer;
  v_note text;
  v_pair integer;
  v_out jsonb := '{}'::jsonb;
  v_prog jsonb;
begin
  select * into v_m from rise_of_empires_matches where id = p_match for update;
  if not found or v_m.status <> 'completed' then raise exception 'ROE: Match is not finished.'; end if;
  for v_mp in select * from rise_of_empires_match_players where match_id = p_match order by side for update loop
    if not v_mp.rewarded then
      v_opp := case when v_mp.player_id = v_m.player_one_id then v_m.player_two_id else v_m.player_one_id end;
      v_mp.result := case when v_m.winner_id is null then 'draw' when v_m.winner_id = v_mp.player_id then 'win' else 'loss' end;
      v_gold := case v_mp.result when 'win' then 100 else 50 end;
      v_xp := case v_mp.result when 'win' then 120 when 'loss' then 60 else 80 end + 5 * least(20, v_mp.kills);
      v_note := null;
      select count(*) into v_pair from rise_of_empires_match_players a
        join rise_of_empires_match_players b on b.match_id = a.match_id and b.player_id = v_opp
        join rise_of_empires_matches m on m.id = a.match_id
       where a.player_id = v_mp.player_id and a.rewarded and a.reward_amount > 0 and m.completed_at > now() - interval '24 hours';
      if v_m.current_turn < 6 then
        v_gold := 0; v_xp := 0; v_note := 'Match too short for rewards';
      elsif v_pair >= 5 then
        v_gold := 0; v_xp := v_xp / 2; v_note := 'Daily limit against this opponent reached';
      end if;
      perform rise_of_empires_ensure_profile(v_mp.player_id);
      perform 1 from rise_of_empires_profiles where id = v_mp.player_id for update;
      v_prog := rise_of_empires_add_progress(v_mp.player_id, v_gold, v_xp, 'Online match ' || v_mp.result, p_match::text);
      update rise_of_empires_profiles set
          wins = wins + (v_mp.result = 'win')::integer, losses = losses + (v_mp.result = 'loss')::integer,
          draws = draws + (v_mp.result = 'draw')::integer, total_matches = total_matches + 1, kills = kills + v_mp.kills
       where id = v_mp.player_id;
      perform rise_of_empires_add_faction_progress(v_mp.player_id, v_mp.faction_id, v_xp, v_mp.result);
      perform rise_of_empires_count_units(v_mp.player_id, v_mp.army_configuration);
      update rise_of_empires_match_players set result = v_mp.result, reward_amount = v_gold, xp_awarded = v_xp, rewarded = true, reward_note = v_note
       where id = v_mp.id;
    end if;
    select v_out || jsonb_build_object(player_id::text, jsonb_build_object('result', result, 'gold', reward_amount, 'xp', xp_awarded, 'note', reward_note))
      into v_out from rise_of_empires_match_players where id = v_mp.id;
  end loop;
  return v_out;
end;
$$;

-- Ends a match (decided by the Edge Function's rules engine) and pays rewards once.
create or replace function public.rise_of_empires_complete_match(p_match uuid, p_winner uuid, p_reason text, p_turn integer, p_kills jsonb, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_m rise_of_empires_matches;
begin
  select * into v_m from rise_of_empires_matches where id = p_match for update;
  if not found then raise exception 'ROE: Match not found.'; end if;
  if v_m.status in ('deploy','battle') then
    if p_winner is not null and p_winner <> v_m.player_one_id and p_winner <> v_m.player_two_id then
      raise exception 'ROE: Winner is not in this match.';
    end if;
    update rise_of_empires_matches set status = 'completed', winner_id = p_winner, end_reason = left(p_reason, 24),
        current_turn = greatest(current_turn, coalesce(p_turn, 0)), board_state = coalesce(p_state, board_state),
        completed_at = now(), updated_at = now(), version = version + 1, turn_deadline = null, active_player_id = null
     where id = p_match;
    update rise_of_empires_match_players set kills = coalesce((p_kills ->> side::text)::integer, 0) where match_id = p_match;
  elsif v_m.status <> 'completed' then
    raise exception 'ROE: Match can''t be completed.';
  end if;
  return rise_of_empires_award_match(p_match);
end;
$$;

-- Pays a replayed single-player match once. Rewards depend on difficulty; matches under
-- 90 seconds or 6 turns pay nothing; 15 rewarded matches per rolling 24 hours.
create or replace function public.rise_of_empires_award_solo(p_solo uuid, p_uid uuid, p_result text, p_turns integer, p_kills integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_s rise_of_empires_solo_matches;
  v_gold integer;
  v_xp integer;
  v_note text;
  v_today integer;
  v_prog jsonb;
begin
  select * into v_s from rise_of_empires_solo_matches where id = p_solo and player_id = p_uid for update;
  if not found then raise exception 'ROE: That single-player match wasn''t found.'; end if;
  if v_s.status = 'completed' then
    return jsonb_build_object('result', v_s.result, 'gold', v_s.reward_gold, 'xp', v_s.reward_xp, 'note', v_s.reward_note, 'repeat', true);
  end if;
  if v_s.status <> 'active' then raise exception 'ROE: That single-player match expired.'; end if;
  if p_result not in ('win','loss','draw') then raise exception 'ROE: Bad result.'; end if;
  v_gold := case v_s.difficulty when 'easy' then 40 when 'normal' then 60 when 'hard' then 80 else 100 end;
  v_xp := case v_s.difficulty when 'easy' then 50 when 'normal' then 70 when 'hard' then 90 else 110 end;
  if p_result <> 'win' then v_gold := v_gold / 2; v_xp := v_xp / 2; end if;
  v_xp := v_xp + 2 * least(20, greatest(0, p_kills));
  select count(*) into v_today from rise_of_empires_solo_matches
   where player_id = p_uid and status = 'completed' and reward_gold > 0 and completed_at > now() - interval '24 hours';
  if now() - v_s.started_at < interval '90 seconds' or p_turns < 6 then
    v_gold := 0; v_xp := 0; v_note := 'Match too short for rewards';
  elsif v_today >= 15 then
    v_gold := 0; v_xp := v_xp / 2; v_note := 'Daily single-player gold limit reached';
  end if;
  perform 1 from rise_of_empires_profiles where id = p_uid for update;
  v_prog := rise_of_empires_add_progress(p_uid, v_gold, v_xp, 'Single player (' || v_s.difficulty || ') ' || p_result, p_solo::text);
  update rise_of_empires_profiles set solo_matches = solo_matches + 1, solo_wins = solo_wins + (p_result = 'win')::integer where id = p_uid;
  perform rise_of_empires_add_faction_progress(p_uid, v_s.faction_id, v_xp, p_result);
  perform rise_of_empires_count_units(p_uid, v_s.army);
  update rise_of_empires_solo_matches set status = 'completed', result = p_result, turns = p_turns, reward_gold = v_gold,
      reward_xp = v_xp, reward_note = v_note, completed_at = now() where id = p_solo;
  return jsonb_build_object('result', p_result, 'gold', v_gold, 'xp', v_xp, 'note', v_note,
    'total_gold', v_prog -> 'gold', 'total_xp', v_prog -> 'xp', 'level', v_prog -> 'level');
end;
$$;

-- ----------------------------------------------------------------------------- permissions
alter table public.rise_of_empires_units enable row level security;
alter table public.rise_of_empires_profiles enable row level security;
alter table public.rise_of_empires_player_units enable row level security;
alter table public.rise_of_empires_player_factions enable row level security;
alter table public.rise_of_empires_player_unit_stats enable row level security;
alter table public.rise_of_empires_matches enable row level security;
alter table public.rise_of_empires_match_players enable row level security;
alter table public.rise_of_empires_match_state enable row level security;
alter table public.rise_of_empires_matchmaking_queue enable row level security;
alter table public.rise_of_empires_match_events enable row level security;
alter table public.rise_of_empires_solo_matches enable row level security;
alter table public.rise_of_empires_transactions enable row level security;

-- Browsers never write tables directly; they may only read what the policies allow.
revoke all on public.rise_of_empires_units, public.rise_of_empires_profiles, public.rise_of_empires_player_units,
  public.rise_of_empires_player_factions, public.rise_of_empires_player_unit_stats, public.rise_of_empires_matches,
  public.rise_of_empires_match_players, public.rise_of_empires_match_state, public.rise_of_empires_matchmaking_queue,
  public.rise_of_empires_match_events, public.rise_of_empires_solo_matches, public.rise_of_empires_transactions
  from anon, authenticated;
grant all on public.rise_of_empires_units, public.rise_of_empires_profiles, public.rise_of_empires_player_units,
  public.rise_of_empires_player_factions, public.rise_of_empires_player_unit_stats, public.rise_of_empires_matches,
  public.rise_of_empires_match_players, public.rise_of_empires_match_state, public.rise_of_empires_matchmaking_queue,
  public.rise_of_empires_match_events, public.rise_of_empires_solo_matches, public.rise_of_empires_transactions
  to service_role;
grant select on public.rise_of_empires_units, public.rise_of_empires_profiles, public.rise_of_empires_player_units,
  public.rise_of_empires_player_factions, public.rise_of_empires_player_unit_stats, public.rise_of_empires_matches,
  public.rise_of_empires_match_players, public.rise_of_empires_match_events, public.rise_of_empires_solo_matches,
  public.rise_of_empires_transactions
  to authenticated;

-- Helper for policies: is the caller one of the match's players?
create or replace function public.rise_of_empires_in_match(p_match uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from rise_of_empires_matches m where m.id = p_match
                  and (m.player_one_id = (select auth.uid()) or m.player_two_id = (select auth.uid())));
$$;

drop policy if exists "ROE catalog is public" on public.rise_of_empires_units;
create policy "ROE catalog is public" on public.rise_of_empires_units for select to authenticated using (true);
drop policy if exists "ROE own profile" on public.rise_of_empires_profiles;
create policy "ROE own profile" on public.rise_of_empires_profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "ROE own units" on public.rise_of_empires_player_units;
create policy "ROE own units" on public.rise_of_empires_player_units for select to authenticated using (player_id = (select auth.uid()));
drop policy if exists "ROE own factions" on public.rise_of_empires_player_factions;
create policy "ROE own factions" on public.rise_of_empires_player_factions for select to authenticated using (player_id = (select auth.uid()));
drop policy if exists "ROE own unit stats" on public.rise_of_empires_player_unit_stats;
create policy "ROE own unit stats" on public.rise_of_empires_player_unit_stats for select to authenticated using (player_id = (select auth.uid()));
drop policy if exists "ROE match players see match" on public.rise_of_empires_matches;
create policy "ROE match players see match" on public.rise_of_empires_matches for select to authenticated
  using (player_one_id = (select auth.uid()) or player_two_id = (select auth.uid()));
drop policy if exists "ROE match players see players" on public.rise_of_empires_match_players;
create policy "ROE match players see players" on public.rise_of_empires_match_players for select to authenticated
  using (public.rise_of_empires_in_match(match_id));
drop policy if exists "ROE match players see events" on public.rise_of_empires_match_events;
create policy "ROE match players see events" on public.rise_of_empires_match_events for select to authenticated
  using (public.rise_of_empires_in_match(match_id));
drop policy if exists "ROE own solo matches" on public.rise_of_empires_solo_matches;
create policy "ROE own solo matches" on public.rise_of_empires_solo_matches for select to authenticated using (player_id = (select auth.uid()));
drop policy if exists "ROE own transactions" on public.rise_of_empires_transactions;
create policy "ROE own transactions" on public.rise_of_empires_transactions for select to authenticated using (player_id = (select auth.uid()));
-- rise_of_empires_match_state and rise_of_empires_matchmaking_queue have no policies: service role only.
-- (army_configuration in match_players is readable by both players, but the browser
-- only receives the opponent's deployment POSITIONS once both armies are locked in.)

do $$
declare f text;
begin
  -- Player-callable functions
  foreach f in array array[
    'rise_of_empires_get_profile()', 'rise_of_empires_set_username(text)', 'rise_of_empires_set_avatar(text)',
    'rise_of_empires_my_history(integer)', 'rise_of_empires_leaderboard(text, text)',
    'rise_of_empires_level(integer)', 'rise_of_empires_faction_level(integer)', 'rise_of_empires_in_match(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Server-only functions (the Edge Function's service role). Never callable from a browser.
  foreach f in array array[
    'rise_of_empires_ensure_profile(uuid)', 'rise_of_empires_add_progress(uuid, integer, integer, text, text)',
    'rise_of_empires_add_faction_progress(uuid, text, integer, text)', 'rise_of_empires_count_units(uuid, jsonb)',
    'rise_of_empires_owned_units(uuid)', 'rise_of_empires_unlock_unit(uuid, text)', 'rise_of_empires_leave_all(uuid)',
    'rise_of_empires_cleanup()', 'rise_of_empires_new_code()', 'rise_of_empires_player_card(uuid)',
    'rise_of_empires_create_private(uuid)', 'rise_of_empires_join_private(uuid, text)',
    'rise_of_empires_enqueue(uuid, text, jsonb, text)', 'rise_of_empires_queue_status(uuid)',
    'rise_of_empires_award_match(uuid)', 'rise_of_empires_complete_match(uuid, uuid, text, integer, jsonb, jsonb)',
    'rise_of_empires_award_solo(uuid, uuid, text, integer, integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ----------------------------------------------------------------------------- realtime
-- Lobby and match updates: the match row is pushed to its two players (RLS applies).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rise_of_empires_matches') then
    alter publication supabase_realtime add table public.rise_of_empires_matches;
  end if;
end $$;

-- Private broadcast channel "roe-match:<match id>": only that match's two players may
-- join it. The server sends validated events there; players only use it for presence
-- (who is connected). Messages from players are never trusted as game actions.
drop policy if exists "Rise of Empires match players receive" on realtime.messages;
create policy "Rise of Empires match players receive" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select realtime.topic()) like 'roe-match:%'
    and exists (
      select 1 from public.rise_of_empires_matches m
       where 'roe-match:' || m.id::text = (select realtime.topic())
         and (m.player_one_id = (select auth.uid()) or m.player_two_id = (select auth.uid()))
    )
  );

drop policy if exists "Rise of Empires match players presence" on realtime.messages;
create policy "Rise of Empires match players presence" on realtime.messages
  for insert to authenticated with check (
    realtime.messages.extension = 'presence'
    and (select realtime.topic()) like 'roe-match:%'
    and exists (
      select 1 from public.rise_of_empires_matches m
       where 'roe-match:' || m.id::text = (select realtime.topic())
         and (m.player_one_id = (select auth.uid()) or m.player_two_id = (select auth.uid()))
    )
  );
