-- =============================================================================
-- Droid Factory: Supabase schema
--
-- Run this whole file once in the Supabase SQL Editor (Dashboard > SQL Editor >
-- New query > paste > Run), then run seed.sql. Both files are safe to run again
-- after an update: they create what's missing and replace functions and policies.
--
-- Every table and function starts with droid_factory_ because this Supabase
-- project is shared with other Gaby's Arcade games.
--
-- Security model
--   * Browsers use the publishable key and can only READ their own rows (RLS).
--   * Every change goes through a SECURITY DEFINER function below that checks the
--     rules: prices come from droid_factory_items (seed.sql), never from the browser.
--   * Credits can only change inside these functions, in one transaction, with the
--     player's profile row locked (FOR UPDATE), so double-spends are impossible.
--   * Multiplayer combat runs in the droid-factory Edge Function with the service
--     role. Only the service role may start/complete a match and pay rewards, and
--     droid_factory_match_results has UNIQUE (match_id, user_id), so a match can
--     never be rewarded twice.
-- =============================================================================


-- ----------------------------------------------------------------------------- tables
create table if not exists public.droid_factory_items (
  id text primary key,
  type text not null check (type in ('body','dome','mobility','accessory','weapon','armor','upgrade','finish','pattern')),
  name text not null,
  price integer not null default 0 check (price >= 0),
  unlock_level integer not null default 0,
  unlock_tier integer not null default 0,
  slot text,
  costs integer[] not null default '{}',
  starter boolean not null default false
);

create table if not exists public.droid_factory_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  credits bigint not null default 5000 check (credits >= 0),
  xp integer not null default 0 check (xp >= 0),
  highest_tier integer not null default 0 check (highest_tier between 0 and 5),
  upgrades jsonb not null default '{}'::jsonb,
  active_build_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.droid_factory_player_inventory (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.droid_factory_items (id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.droid_factory_droid_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  build jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists droid_factory_droid_builds_user on public.droid_factory_droid_builds (user_id);

create table if not exists public.droid_factory_player_statistics (
  user_id uuid primary key references auth.users (id) on delete cascade,
  matches integer not null default 0, wins integer not null default 0, losses integer not null default 0, draws integer not null default 0,
  kos integer not null default 0, damage_dealt bigint not null default 0, damage_taken bigint not null default 0,
  shots integer not null default 0, hits integer not null default 0,
  tournaments_won integer not null default 0, tournaments_played integer not null default 0,
  credits_earned bigint not null default 0, credits_spent bigint not null default 0, play_seconds bigint not null default 0,
  mp_matches integer not null default 0, mp_wins integer not null default 0, mp_losses integer not null default 0,
  streak integer not null default 0, best_streak integer not null default 0,
  weapon_use jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.droid_factory_game_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  amount bigint not null,
  item_id text,
  balance_after bigint not null,
  note text not null default '',
  ref uuid,
  created_at timestamptz not null default now()
);
create index if not exists droid_factory_game_transactions_user on public.droid_factory_game_transactions (user_id, created_at desc);

create table if not exists public.droid_factory_solo_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('quick','tournament')),
  difficulty text,
  tier integer,
  round integer,
  reward_full integer not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  result text,
  reward integer,
  opponent text,
  arena text
);
create index if not exists droid_factory_solo_matches_user on public.droid_factory_solo_matches (user_id, started_at desc);

create table if not exists public.droid_factory_tournament_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tier integer not null check (tier between 1 and 5),
  round integer not null default 0,
  status text not null default 'active' check (status in ('active','won','eliminated')),
  bracket jsonb,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.droid_factory_matches (
  id uuid primary key default gen_random_uuid(),
  visibility text not null check (visibility in ('public','private','queue')),
  code text,
  status text not null default 'waiting' check (status in ('waiting','active','finished','cancelled')),
  host_id uuid not null references auth.users (id) on delete cascade,
  guest_id uuid references auth.users (id) on delete set null,
  host_name text not null default 'Host',
  guest_name text,
  host_build jsonb,
  guest_build jsonb,
  host_ready boolean not null default false,
  guest_ready boolean not null default false,
  host_seen timestamptz not null default now(),
  guest_seen timestamptz,
  arena_id text,
  seed integer,
  forfeit_by uuid,
  winner_id uuid,
  end_reason text,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  fight_at timestamptz,
  ended_at timestamptz
);
create index if not exists droid_factory_matches_open on public.droid_factory_matches (status, visibility, created_at);
create unique index if not exists droid_factory_matches_code on public.droid_factory_matches (code) where status = 'waiting' and code is not null;

-- Authoritative combat state. Only the Edge Function (service role) reads or writes it.
create table if not exists public.droid_factory_match_state (
  match_id uuid primary key references public.droid_factory_matches (id) on delete cascade,
  state jsonb not null,
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.droid_factory_matchmaking_queue (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  build_id uuid not null,
  match_id uuid,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);

create table if not exists public.droid_factory_match_results (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.droid_factory_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  result text not null check (result in ('win','loss','draw')),
  reward integer not null,
  opponent text,
  arena text,
  created_at timestamptz not null default now(),
  unique (match_id, user_id)
);

-- ----------------------------------------------------------------------------- helpers
create or replace function public.droid_factory_level(p_xp integer)
returns integer language sql immutable as $$
  select least(50, 1 + floor(sqrt(greatest(0, p_xp)::numeric / 150))::integer);
$$;

create or replace function public.droid_factory_tournament_rounds(p_tier integer)
returns integer language sql immutable as $$
  select case p_tier when 1 then 3 when 2 then 3 when 3 then 4 when 4 then 4 when 5 then 5 else 0 end;
$$;

-- The one place match rewards are defined on the server (mirrors src/data/catalog.js).
-- Winner: full reward. Loser (or draw): exactly half, rounded down.
create or replace function public.droid_factory_calculate_match_reward(p_kind text, p_difficulty text, p_tier integer, p_round integer, p_result text)
returns integer language plpgsql immutable as $$
declare full_reward integer;
begin
  if p_kind = 'quick' then
    full_reward := case p_difficulty when 'easy' then 300 when 'normal' then 600 when 'hard' then 1000 when 'expert' then 1600 else 0 end;
  elsif p_kind = 'tournament' then
    full_reward := round((case p_tier when 1 then 500 when 2 then 1000 when 3 then 2000 when 4 then 4000 when 5 then 8000 else 0 end) * (1 + 0.25 * coalesce(p_round, 0)));
  elsif p_kind = 'multiplayer' then
    full_reward := 1200;
  else
    full_reward := 0;
  end if;
  if p_result = 'win' then return full_reward; end if;
  return floor(full_reward / 2.0)::integer;
end;
$$;

create or replace function public.droid_factory_champion_bonus(p_tier integer)
returns integer language sql immutable as $$
  select 3 * (case p_tier when 1 then 500 when 2 then 1000 when 3 then 2000 when 4 then 4000 when 5 then 8000 else 0 end);
$$;

-- Creates the caller's profile, statistics and starter inventory the first time.
create or replace function public.droid_factory_ensure_profile(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if p_uid is null then raise exception 'DF: Sign in first.' using errcode = '42501'; end if;
  if exists (select 1 from droid_factory_profiles where user_id = p_uid) then return; end if;
  select left(coalesce(raw_user_meta_data ->> 'display_name', ''), 18) into v_name from auth.users where id = p_uid;
  insert into droid_factory_profiles (user_id, display_name) values (p_uid, regexp_replace(coalesce(v_name, ''), '[^A-Za-z0-9 _.''!-]', '', 'g'))
    on conflict (user_id) do nothing;
  insert into droid_factory_player_statistics (user_id) values (p_uid) on conflict (user_id) do nothing;
  insert into droid_factory_player_inventory (user_id, item_id)
    select p_uid, id from droid_factory_items where starter
    on conflict do nothing;
end;
$$;

-- Checks and cleans a build: every part must exist, fit its slot and be owned.
create or replace function public.droid_factory_clean_build(p_uid uuid, p_build jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b jsonb := coalesce(p_build, '{}'::jsonb);
  v_name text;
  v_part text;
  v_slot text;
  v_w jsonb := '[null, null]'::jsonb;
  v_acc jsonb := '{"dome_top": null, "dome_side": null, "body_front": null, "body_back": null}'::jsonb;
  v_colors jsonb := '{}'::jsonb;
  v_key text;
  v_val text;
  i integer;
begin
  v_name := left(trim(regexp_replace(coalesce(b ->> 'name', 'Unit DF-1'), '[^A-Za-z0-9 _.''!#-]', '', 'g')), 24);
  if v_name = '' then v_name := 'Unnamed Droid'; end if;
  foreach v_slot in array array['body','dome','mobility'] loop
    v_part := b ->> v_slot;
    if not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_part and it.type = v_slot) then
      raise exception 'DF: Your droid uses a % you don''t own.', v_slot;
    end if;
  end loop;
  v_part := nullif(b ->> 'armor', '');
  if v_part is not null and not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_part and it.type = 'armor') then
    raise exception 'DF: Your droid uses armor you don''t own.';
  end if;
  for i in 0..1 loop
    v_val := nullif(b -> 'weapons' ->> i, '');
    if v_val is not null then
      if not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_val and it.type = 'weapon') then
        raise exception 'DF: Your droid uses a weapon you don''t own.';
      end if;
      v_w := jsonb_set(v_w, array[i::text], to_jsonb(v_val));
    end if;
  end loop;
  if v_w ->> 0 is null and v_w ->> 1 is null then raise exception 'DF: Equip at least one weapon.'; end if;
  foreach v_slot in array array['dome_top','dome_side','body_front','body_back'] loop
    v_val := nullif(b -> 'accessories' ->> v_slot, '');
    if v_val is not null then
      if not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_val and it.type = 'accessory' and it.slot = v_slot) then
        raise exception 'DF: Your droid uses an accessory you don''t own.';
      end if;
      v_acc := jsonb_set(v_acc, array[v_slot], to_jsonb(v_val));
    end if;
  end loop;
  for v_key, v_val in select key, value from jsonb_each_text(coalesce(b -> 'paint' -> 'colors', '{}'::jsonb)) loop
    if v_key in ('body','secondary','dome','legs','weapon','armor','panel','accent','metal','light') and v_val ~* '^#[0-9a-f]{6}$' then
      v_colors := v_colors || jsonb_build_object(v_key, lower(v_val));
    end if;
  end loop;
  v_val := coalesce(b -> 'paint' ->> 'finish', 'finish_matte');
  if not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_val and it.type = 'finish') then
    raise exception 'DF: Your droid uses a paint finish you don''t own.';
  end if;
  v_part := coalesce(b -> 'paint' ->> 'pattern', 'pattern_none');
  if not exists (select 1 from droid_factory_items it join droid_factory_player_inventory inv on inv.item_id = it.id and inv.user_id = p_uid where it.id = v_part and it.type = 'pattern') then
    raise exception 'DF: Your droid uses a paint pattern you don''t own.';
  end if;
  return jsonb_build_object(
    'name', v_name, 'body', b ->> 'body', 'dome', b ->> 'dome', 'mobility', b ->> 'mobility',
    'armor', nullif(b ->> 'armor', ''), 'accessories', v_acc, 'weapons', v_w,
    'paint', jsonb_build_object('colors', v_colors, 'finish', v_val, 'pattern', v_part));
end;
$$;

-- ----------------------------------------------------------------------------- profile
create or replace function public.droid_factory_get_profile()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform droid_factory_ensure_profile(v_uid);
  return jsonb_build_object(
    'profile', (select to_jsonb(p) - 'user_id' from droid_factory_profiles p where p.user_id = v_uid),
    'inventory', coalesce((select jsonb_agg(item_id order by item_id) from droid_factory_player_inventory where user_id = v_uid), '[]'::jsonb),
    'builds', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'build', build, 'updated_at', updated_at) order by created_at) from droid_factory_droid_builds where user_id = v_uid), '[]'::jsonb),
    'stats', (select to_jsonb(s) - 'user_id' from droid_factory_player_statistics s where s.user_id = v_uid),
    'tournament', (select jsonb_build_object('tier', tier, 'round', round, 'status', status, 'bracket', bracket) from droid_factory_tournament_progress where user_id = v_uid),
    'history', coalesce((select jsonb_agg(h order by h ->> 'at' desc) from (
        (select jsonb_build_object('at', completed_at, 'kind', kind, 'result', result, 'reward', reward, 'opp', opponent, 'arena', arena) as h
           from droid_factory_solo_matches where user_id = v_uid and completed_at is not null and result in ('win','loss','draw') order by completed_at desc limit 15)
        union all
        (select jsonb_build_object('at', created_at, 'kind', 'mp', 'result', result, 'reward', reward, 'opp', opponent, 'arena', arena)
           from droid_factory_match_results where user_id = v_uid order by created_at desc limit 15)) q), '[]'::jsonb),
    'transactions', coalesce((select jsonb_agg(to_jsonb(t) - 'user_id' order by t.created_at desc) from (select * from droid_factory_game_transactions where user_id = v_uid order by created_at desc limit 30) t), '[]'::jsonb)
  );
end;
$$;

create or replace function public.droid_factory_set_display_name(p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform droid_factory_ensure_profile(v_uid);
  update droid_factory_profiles
     set display_name = left(trim(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9 _.''!-]', '', 'g')), 18), updated_at = now()
   where user_id = v_uid;
  return droid_factory_get_profile();
end;
$$;

-- ----------------------------------------------------------------------------- shop
create or replace function public.droid_factory_purchase_item(p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_it droid_factory_items;
  v_p droid_factory_profiles;
begin
  perform droid_factory_ensure_profile(v_uid);
  select * into v_p from droid_factory_profiles where user_id = v_uid for update;
  select * into v_it from droid_factory_items where id = p_item;
  if not found or v_it.type = 'upgrade' then raise exception 'DF: That item isn''t for sale.'; end if;
  if exists (select 1 from droid_factory_player_inventory where user_id = v_uid and item_id = p_item) then raise exception 'DF: You already own this.'; end if;
  if droid_factory_level(v_p.xp) < v_it.unlock_level then raise exception 'DF: Locked: reach level %.', v_it.unlock_level; end if;
  if v_p.highest_tier < v_it.unlock_tier then raise exception 'DF: Locked: win Tournament Tier %.', v_it.unlock_tier; end if;
  if v_p.credits < v_it.price then raise exception 'DF: Not enough credits.'; end if;
  update droid_factory_profiles set credits = credits - v_it.price, updated_at = now() where user_id = v_uid;
  insert into droid_factory_player_inventory (user_id, item_id) values (v_uid, p_item);
  update droid_factory_player_statistics set credits_spent = credits_spent + v_it.price, updated_at = now() where user_id = v_uid;
  insert into droid_factory_game_transactions (user_id, kind, amount, item_id, balance_after)
    values (v_uid, 'purchase', -v_it.price, p_item, v_p.credits - v_it.price);
  return droid_factory_get_profile() || jsonb_build_object('result', jsonb_build_object('item', p_item, 'price', v_it.price));
end;
$$;

create or replace function public.droid_factory_upgrade_component(p_upgrade text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_it droid_factory_items;
  v_p droid_factory_profiles;
  v_lv integer;
  v_cost integer;
begin
  perform droid_factory_ensure_profile(v_uid);
  select * into v_p from droid_factory_profiles where user_id = v_uid for update;
  select * into v_it from droid_factory_items where id = p_upgrade and type = 'upgrade';
  if not found then raise exception 'DF: Unknown upgrade.'; end if;
  v_lv := coalesce((v_p.upgrades ->> p_upgrade)::integer, 0);
  if v_lv >= coalesce(array_length(v_it.costs, 1), 0) then raise exception 'DF: Already at the maximum level.'; end if;
  v_cost := v_it.costs[v_lv + 1];
  if v_p.credits < v_cost then raise exception 'DF: Not enough credits.'; end if;
  update droid_factory_profiles
     set credits = credits - v_cost, upgrades = upgrades || jsonb_build_object(p_upgrade, v_lv + 1), updated_at = now()
   where user_id = v_uid;
  update droid_factory_player_statistics set credits_spent = credits_spent + v_cost, updated_at = now() where user_id = v_uid;
  insert into droid_factory_game_transactions (user_id, kind, amount, item_id, balance_after, note)
    values (v_uid, 'upgrade', -v_cost, p_upgrade, v_p.credits - v_cost, 'Level ' || (v_lv + 1));
  return droid_factory_get_profile() || jsonb_build_object('result', jsonb_build_object('level', v_lv + 1, 'cost', v_cost));
end;
$$;

-- ----------------------------------------------------------------------------- builds
create or replace function public.droid_factory_save_build(p_id uuid, p_build jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_clean jsonb;
  v_id uuid;
begin
  perform droid_factory_ensure_profile(v_uid);
  perform 1 from droid_factory_profiles where user_id = v_uid for update;
  v_clean := droid_factory_clean_build(v_uid, p_build);
  if p_id is not null and exists (select 1 from droid_factory_droid_builds where id = p_id and user_id = v_uid) then
    update droid_factory_droid_builds set name = v_clean ->> 'name', build = v_clean, updated_at = now() where id = p_id;
    v_id := p_id;
  else
    if (select count(*) from droid_factory_droid_builds where user_id = v_uid) >= 12 then
      raise exception 'DF: You can keep up to 12 droids. Delete one first.';
    end if;
    insert into droid_factory_droid_builds (user_id, name, build) values (v_uid, v_clean ->> 'name', v_clean) returning id into v_id;
  end if;
  update droid_factory_profiles set active_build_id = coalesce(active_build_id, v_id), updated_at = now() where user_id = v_uid;
  return droid_factory_get_profile() || jsonb_build_object('result', jsonb_build_object('id', v_id));
end;
$$;

create or replace function public.droid_factory_delete_build(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform droid_factory_ensure_profile(v_uid);
  if (select count(*) from droid_factory_droid_builds where user_id = v_uid) <= 1 then raise exception 'DF: You need at least one droid.'; end if;
  delete from droid_factory_droid_builds where id = p_id and user_id = v_uid;
  update droid_factory_profiles
     set active_build_id = (select id from droid_factory_droid_builds where user_id = v_uid order by created_at limit 1), updated_at = now()
   where user_id = v_uid and (active_build_id = p_id or active_build_id is null);
  return droid_factory_get_profile();
end;
$$;

create or replace function public.droid_factory_set_active_build(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform droid_factory_ensure_profile(v_uid);
  if not exists (select 1 from droid_factory_droid_builds where id = p_id and user_id = v_uid) then raise exception 'DF: Droid not found.'; end if;
  update droid_factory_profiles set active_build_id = p_id, updated_at = now() where user_id = v_uid;
  return droid_factory_get_profile();
end;
$$;

-- Equips one owned item on a saved droid. p_slot: body, dome, mobility, armor,
-- weapon0, weapon1, dome_top, dome_side, body_front, body_back (null p_item clears).
create or replace function public.droid_factory_equip_component(p_build_id uuid, p_slot text, p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_build jsonb;
begin
  perform droid_factory_ensure_profile(v_uid);
  select build into v_build from droid_factory_droid_builds where id = p_build_id and user_id = v_uid for update;
  if not found then raise exception 'DF: Droid not found.'; end if;
  if p_slot in ('body','dome','mobility','armor') then
    v_build := jsonb_set(v_build, array[p_slot], coalesce(to_jsonb(p_item), 'null'::jsonb));
  elsif p_slot in ('weapon0','weapon1') then
    v_build := jsonb_set(v_build, array['weapons', right(p_slot, 1)], coalesce(to_jsonb(p_item), 'null'::jsonb));
  elsif p_slot in ('dome_top','dome_side','body_front','body_back') then
    v_build := jsonb_set(v_build, array['accessories', p_slot], coalesce(to_jsonb(p_item), 'null'::jsonb));
  else
    raise exception 'DF: Unknown slot.';
  end if;
  return droid_factory_save_build(p_build_id, v_build);
end;
$$;

-- ----------------------------------------------------------------------------- single player
-- Single-player battles run in the browser, so the server can't watch them. It still
-- decides the reward amount, pays each match only once, refuses matches that ended too
-- fast to be real, and limits how many can be started per hour.
create or replace function public.droid_factory_start_solo_match(p_kind text, p_difficulty text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_t droid_factory_tournament_progress;
  v_id uuid;
  v_reward integer;
begin
  perform droid_factory_ensure_profile(v_uid);
  perform 1 from droid_factory_profiles where user_id = v_uid for update;
  if (select count(*) from droid_factory_solo_matches where user_id = v_uid and started_at > now() - interval '1 hour') >= 60 then
    raise exception 'DF: That''s a lot of matches! Take a short break and try again soon.';
  end if;
  if exists (select 1 from droid_factory_solo_matches where user_id = v_uid and started_at > now() - interval '4 seconds') then
    raise exception 'DF: Slow down a little.';
  end if;
  -- an unfinished earlier match is closed without a reward
  update droid_factory_solo_matches set completed_at = now(), result = 'abandoned', reward = 0 where user_id = v_uid and completed_at is null;
  if p_kind = 'quick' then
    if p_difficulty not in ('easy','normal','hard','expert') then raise exception 'DF: Unknown difficulty.'; end if;
    v_reward := droid_factory_calculate_match_reward('quick', p_difficulty, null, null, 'win');
    insert into droid_factory_solo_matches (user_id, kind, difficulty, reward_full) values (v_uid, 'quick', p_difficulty, v_reward) returning id into v_id;
  elsif p_kind = 'tournament' then
    select * into v_t from droid_factory_tournament_progress where user_id = v_uid and status = 'active';
    if not found then raise exception 'DF: No tournament in progress.'; end if;
    v_reward := droid_factory_calculate_match_reward('tournament', null, v_t.tier, v_t.round, 'win');
    insert into droid_factory_solo_matches (user_id, kind, tier, round, reward_full) values (v_uid, 'tournament', v_t.tier, v_t.round, v_reward) returning id into v_id;
  else
    raise exception 'DF: Unknown match type.';
  end if;
  return jsonb_build_object('id', v_id, 'reward', v_reward);
end;
$$;

create or replace function public.droid_factory_complete_solo_match(p_id uuid, p_result text, p_summary jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_m droid_factory_solo_matches;
  v_t droid_factory_tournament_progress;
  v_result text := p_result;
  v_reward integer;
  v_bonus integer := 0;
  v_xp integer;
  v_credits bigint;
  v_w text;
  s jsonb := coalesce(p_summary, '{}'::jsonb);
  v_secs integer;
begin
  perform droid_factory_ensure_profile(v_uid);
  perform 1 from droid_factory_profiles where user_id = v_uid for update;
  select * into v_m from droid_factory_solo_matches where id = p_id and user_id = v_uid for update;
  if not found then raise exception 'DF: Match not found.'; end if;
  if v_m.completed_at is not null then raise exception 'DF: This match was already rewarded.'; end if;
  if v_result not in ('win','loss','draw') then raise exception 'DF: Unknown result.'; end if;
  if now() - v_m.started_at < interval '15 seconds' then raise exception 'DF: That match ended too quickly to count.'; end if;
  if now() - v_m.started_at > interval '1 hour' then raise exception 'DF: That match expired.'; end if;
  if v_m.kind = 'tournament' and v_result = 'draw' then v_result := 'loss'; end if;
  v_reward := case when v_result = 'win' then v_m.reward_full else floor(v_m.reward_full / 2.0)::integer end;
  v_xp := case when v_result = 'win' then 120 else 50 end;
  v_secs := least(600, extract(epoch from now() - v_m.started_at)::integer);
  update droid_factory_solo_matches
     set completed_at = now(), result = v_result, reward = v_reward,
         opponent = left(coalesce(s ->> 'opponent', ''), 32), arena = left(coalesce(s ->> 'arena', ''), 16)
   where id = p_id;
  if v_m.kind = 'tournament' then
    select * into v_t from droid_factory_tournament_progress where user_id = v_uid for update;
    if found and v_t.status = 'active' and v_t.tier = v_m.tier and v_t.round = v_m.round then
      if v_result = 'win' then
        if v_t.round + 1 >= droid_factory_tournament_rounds(v_t.tier) then
          v_bonus := droid_factory_champion_bonus(v_t.tier);
          v_xp := v_xp + 600;
          update droid_factory_tournament_progress set round = round + 1, status = 'won', updated_at = now() where user_id = v_uid;
          update droid_factory_profiles set highest_tier = greatest(highest_tier, v_t.tier) where user_id = v_uid;
          update droid_factory_player_statistics set tournaments_won = tournaments_won + 1 where user_id = v_uid;
        else
          update droid_factory_tournament_progress set round = round + 1, updated_at = now() where user_id = v_uid;
        end if;
      else
        update droid_factory_tournament_progress set status = 'eliminated', updated_at = now() where user_id = v_uid;
      end if;
    end if;
  end if;
  update droid_factory_profiles set credits = credits + v_reward + v_bonus, xp = xp + v_xp, updated_at = now()
   where user_id = v_uid returning credits into v_credits;
  update droid_factory_player_statistics set
    matches = matches + 1,
    wins = wins + (v_result = 'win')::integer, losses = losses + (v_result = 'loss')::integer, draws = draws + (v_result = 'draw')::integer,
    kos = kos + (coalesce((s ->> 'ko')::boolean, false) and v_result = 'win')::integer,
    damage_dealt = damage_dealt + least(20000, greatest(0, coalesce((s ->> 'damageDealt')::numeric, 0)))::bigint,
    damage_taken = damage_taken + least(20000, greatest(0, coalesce((s ->> 'damageTaken')::numeric, 0)))::bigint,
    shots = shots + least(3000, greatest(0, coalesce((s ->> 'shots')::integer, 0))),
    hits = hits + least(3000, greatest(0, coalesce((s ->> 'hits')::integer, 0))),
    credits_earned = credits_earned + v_reward + v_bonus,
    play_seconds = play_seconds + v_secs,
    streak = case when v_result = 'win' then streak + 1 else 0 end,
    best_streak = greatest(best_streak, case when v_result = 'win' then streak + 1 else 0 end),
    updated_at = now()
  where user_id = v_uid;
  for v_w in select jsonb_array_elements_text(coalesce(s -> 'weapons', '[]'::jsonb)) limit 2 loop
    if exists (select 1 from droid_factory_items where id = v_w and type = 'weapon') then
      update droid_factory_player_statistics
         set weapon_use = weapon_use || jsonb_build_object(v_w, coalesce((weapon_use ->> v_w)::integer, 0) + 1)
       where user_id = v_uid;
    end if;
  end loop;
  insert into droid_factory_game_transactions (user_id, kind, amount, balance_after, note, ref)
    values (v_uid, 'reward', v_reward, v_credits - v_bonus, initcap(v_m.kind) || ' match ' || v_result, p_id);
  if v_bonus > 0 then
    insert into droid_factory_game_transactions (user_id, kind, amount, balance_after, note, ref)
      values (v_uid, 'reward', v_bonus, v_credits, 'Champion bonus', p_id);
  end if;
  return droid_factory_get_profile() || jsonb_build_object('result', jsonb_build_object('reward', v_reward, 'bonus', v_bonus, 'result', v_result));
end;
$$;

-- ----------------------------------------------------------------------------- tournaments
create or replace function public.droid_factory_start_tournament(p_tier integer, p_bracket jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_high integer;
begin
  perform droid_factory_ensure_profile(v_uid);
  select highest_tier into v_high from droid_factory_profiles where user_id = v_uid for update;
  if p_tier < 1 or p_tier > 5 then raise exception 'DF: Unknown tournament.'; end if;
  if p_tier > v_high + 1 then raise exception 'DF: Win Tier % first.', p_tier - 1; end if;
  if exists (select 1 from droid_factory_tournament_progress where user_id = v_uid and status = 'active') then
    raise exception 'DF: Finish or abandon your current tournament first.';
  end if;
  if pg_column_size(p_bracket) > 300000 then raise exception 'DF: Bracket too large.'; end if;
  insert into droid_factory_tournament_progress (user_id, tier, round, status, bracket)
    values (v_uid, p_tier, 0, 'active', p_bracket)
    on conflict (user_id) do update set tier = excluded.tier, round = 0, status = 'active', bracket = excluded.bracket, started_at = now(), updated_at = now();
  update droid_factory_player_statistics set tournaments_played = tournaments_played + 1 where user_id = v_uid;
  return droid_factory_get_profile();
end;
$$;

-- The bracket is display data only (rounds and rewards are tracked in the row itself).
create or replace function public.droid_factory_save_tournament(p_bracket jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_bracket) > 300000 then raise exception 'DF: Bracket too large.'; end if;
  update droid_factory_tournament_progress set bracket = p_bracket, updated_at = now() where user_id = auth.uid();
end;
$$;

create or replace function public.droid_factory_abandon_tournament()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  delete from droid_factory_tournament_progress where user_id = auth.uid();
  return droid_factory_get_profile();
end;
$$;

-- ----------------------------------------------------------------------------- lobby
create or replace function public.droid_factory_cleanup()
returns void language plpgsql security definer set search_path = public as $$
begin
  update droid_factory_matches set status = 'cancelled', ended_at = now(), updated_at = now(), version = version + 1
   where status = 'waiting' and (host_seen < now() - interval '45 seconds' or created_at < now() - interval '30 minutes');
  update droid_factory_matches set guest_id = null, guest_name = null, guest_build = null, guest_ready = false, host_ready = false, updated_at = now(), version = version + 1
   where status = 'waiting' and guest_id is not null and guest_seen < now() - interval '45 seconds';
  update droid_factory_matches set status = 'cancelled', end_reason = 'abandoned', ended_at = now(), updated_at = now(), version = version + 1
   where status = 'active' and started_at < now() - interval '20 minutes';
  delete from droid_factory_matchmaking_queue where seen_at < now() - interval '30 seconds';
  delete from droid_factory_matches where status in ('cancelled','finished') and updated_at < now() - interval '7 days'
    and not exists (select 1 from droid_factory_match_results r where r.match_id = droid_factory_matches.id);
end;
$$;

create or replace function public.droid_factory_build_snapshot(p_uid uuid, p_build_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_build jsonb;
begin
  select build into v_build from droid_factory_droid_builds where id = p_build_id and user_id = p_uid;
  if not found then raise exception 'DF: Save your droid first (MY DROID COLLECTION).'; end if;
  return droid_factory_clean_build(p_uid, v_build);
end;
$$;

-- Leaves any lobby or queue the caller is in (before hosting or joining another).
create or replace function public.droid_factory_leave_all(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from droid_factory_matchmaking_queue where user_id = p_uid;
  update droid_factory_matches set status = 'cancelled', ended_at = now(), updated_at = now(), version = version + 1
   where host_id = p_uid and status = 'waiting';
  update droid_factory_matches set guest_id = null, guest_name = null, guest_build = null, guest_ready = false, host_ready = false, updated_at = now(), version = version + 1
   where guest_id = p_uid and status = 'waiting';
end;
$$;

create or replace function public.droid_factory_match_json(p_row droid_factory_matches)
returns jsonb language sql stable as $$
  select to_jsonb(p_row) - 'forfeit_by' - 'seed';
$$;

create or replace function public.droid_factory_create_match(p_visibility text, p_name text, p_build_id uuid, p_arena text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_build jsonb;
  v_code text := null;
  v_row droid_factory_matches;
  i integer;
begin
  perform droid_factory_ensure_profile(v_uid);
  perform droid_factory_cleanup();
  if p_arena is not null and p_arena not in ('factory','scrapyard','desert','frozen','volcanic','orbital') then raise exception 'DF: Unknown arena.'; end if;
  v_build := droid_factory_build_snapshot(v_uid, p_build_id);
  perform droid_factory_leave_all(v_uid);
  if p_visibility = 'private' then
    for i in 1..60 loop
      v_code := lpad((floor(random() * 10000))::integer::text, 4, '0');
      exit when not exists (select 1 from droid_factory_matches where code = v_code and status = 'waiting');
      v_code := null;
    end loop;
    if v_code is null then raise exception 'DF: No free room codes right now. Try again in a minute.'; end if;
  end if;
  insert into droid_factory_matches (visibility, code, host_id, host_name, host_build, arena_id)
    values (p_visibility, v_code, v_uid, left(coalesce(nullif(trim(p_name), ''), 'Host'), 18), v_build, p_arena)
    returning * into v_row;
  return droid_factory_match_json(v_row);
end;
$$;

create or replace function public.droid_factory_create_public_match(p_name text, p_build_id uuid, p_arena text default null)
returns jsonb language sql security definer set search_path = public as $$
  select droid_factory_create_match('public', p_name, p_build_id, p_arena);
$$;

create or replace function public.droid_factory_create_private_match(p_name text, p_build_id uuid, p_arena text default null)
returns jsonb language sql security definer set search_path = public as $$
  select droid_factory_create_match('private', p_name, p_build_id, p_arena);
$$;

create or replace function public.droid_factory_join(p_row droid_factory_matches, p_name text, p_build_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_build jsonb;
  v_row droid_factory_matches;
begin
  if p_row.host_id = v_uid then raise exception 'DF: That''s your own room.'; end if;
  if p_row.guest_id is not null and p_row.guest_id <> v_uid then raise exception 'DF: That room is already full.'; end if;
  v_build := droid_factory_build_snapshot(v_uid, p_build_id);
  delete from droid_factory_matchmaking_queue where user_id = v_uid;
  update droid_factory_matches set status = 'cancelled', ended_at = now(), updated_at = now(), version = version + 1
   where host_id = v_uid and status = 'waiting';
  update droid_factory_matches
     set guest_id = v_uid, guest_name = left(coalesce(nullif(trim(p_name), ''), 'Challenger'), 18), guest_build = v_build,
         guest_ready = false, host_ready = false, guest_seen = now(), updated_at = now(), version = version + 1
   where id = p_row.id
   returning * into v_row;
  return droid_factory_match_json(v_row);
end;
$$;

create or replace function public.droid_factory_join_private_match(p_code text, p_name text, p_build_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  perform droid_factory_ensure_profile(auth.uid());
  perform droid_factory_cleanup();
  if p_code !~ '^[0-9]{4}$' then raise exception 'DF: Room codes are 4 digits.'; end if;
  select * into v_row from droid_factory_matches where code = p_code and status = 'waiting' and visibility = 'private' for update;
  if not found then raise exception 'DF: No open room with that code. Check the digits with your friend.'; end if;
  return droid_factory_join(v_row, p_name, p_build_id);
end;
$$;

create or replace function public.droid_factory_join_public_match(p_match uuid, p_name text, p_build_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  perform droid_factory_ensure_profile(auth.uid());
  select * into v_row from droid_factory_matches where id = p_match and status = 'waiting' and visibility = 'public' for update;
  if not found then raise exception 'DF: That room isn''t open any more.'; end if;
  return droid_factory_join(v_row, p_name, p_build_id);
end;
$$;

create or replace function public.droid_factory_list_public_matches()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform droid_factory_cleanup();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'host_name', host_name, 'arena_id', arena_id, 'host_build', host_build, 'created_at', created_at) order by created_at)
    from droid_factory_matches
   where status = 'waiting' and visibility = 'public' and guest_id is null and host_id <> auth.uid()
     and host_seen > now() - interval '20 seconds'
   limit 30), '[]'::jsonb);
end;
$$;

-- PUBLIC MATCH queue: pairs the caller with the longest-waiting player, or queues them.
create or replace function public.droid_factory_enqueue(p_name text, p_build_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_build jsonb;
  v_other droid_factory_matchmaking_queue;
  v_other_build jsonb;
  v_match uuid;
begin
  perform droid_factory_ensure_profile(v_uid);
  v_build := droid_factory_build_snapshot(v_uid, p_build_id);
  perform pg_advisory_xact_lock(hashtext('droid_factory_queue'));
  perform droid_factory_cleanup();
  perform droid_factory_leave_all(v_uid);
  for v_other in select * from droid_factory_matchmaking_queue where user_id <> v_uid and match_id is null order by created_at loop
    begin
      v_other_build := droid_factory_build_snapshot(v_other.user_id, v_other.build_id);
    exception when others then
      delete from droid_factory_matchmaking_queue where user_id = v_other.user_id;
      continue;
    end;
    insert into droid_factory_matches (visibility, host_id, host_name, host_build, guest_id, guest_name, guest_build, guest_seen)
      values ('queue', v_other.user_id, v_other.name, v_other_build, v_uid, left(coalesce(nullif(trim(p_name), ''), 'Challenger'), 18), v_build, now())
      returning id into v_match;
    update droid_factory_matchmaking_queue set match_id = v_match where user_id = v_other.user_id;
    return jsonb_build_object('match_id', v_match);
  end loop;
  insert into droid_factory_matchmaking_queue (user_id, name, build_id)
    values (v_uid, left(coalesce(nullif(trim(p_name), ''), 'Pilot'), 18), p_build_id)
    on conflict (user_id) do update set name = excluded.name, build_id = excluded.build_id, match_id = null, created_at = now(), seen_at = now();
  return jsonb_build_object('match_id', null);
end;
$$;

create or replace function public.droid_factory_queue_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_q droid_factory_matchmaking_queue;
begin
  update droid_factory_matchmaking_queue set seen_at = now() where user_id = auth.uid() returning * into v_q;
  if not found then return jsonb_build_object('match_id', null, 'queued', false); end if;
  if v_q.match_id is not null then
    delete from droid_factory_matchmaking_queue where user_id = auth.uid();
    update droid_factory_matches set host_seen = now() where id = v_q.match_id;
  end if;
  return jsonb_build_object('match_id', v_q.match_id, 'queued', true);
end;
$$;

create or replace function public.droid_factory_dequeue()
returns void language sql security definer set search_path = public as $$
  delete from droid_factory_matchmaking_queue where user_id = auth.uid();
$$;

create or replace function public.droid_factory_get_match(p_match uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  select * into v_row from droid_factory_matches where id = p_match and (host_id = auth.uid() or guest_id = auth.uid());
  if not found then return null; end if;
  return droid_factory_match_json(v_row);
end;
$$;

create or replace function public.droid_factory_heartbeat(p_match uuid)
returns void language sql security definer set search_path = public as $$
  update droid_factory_matches
     set host_seen = case when host_id = auth.uid() then now() else host_seen end,
         guest_seen = case when guest_id = auth.uid() then now() else guest_seen end
   where id = p_match and (host_id = auth.uid() or guest_id = auth.uid());
$$;

create or replace function public.droid_factory_set_player_ready(p_match uuid, p_ready boolean, p_build_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row droid_factory_matches;
  v_build jsonb;
begin
  select * into v_row from droid_factory_matches where id = p_match for update;
  if not found or (v_row.host_id <> v_uid and v_row.guest_id is distinct from v_uid) then raise exception 'DF: You''re not in that match.'; end if;
  if v_row.status <> 'waiting' then raise exception 'DF: The match has already started.'; end if;
  if p_ready then v_build := droid_factory_build_snapshot(v_uid, p_build_id); end if;
  if v_row.host_id = v_uid then
    update droid_factory_matches set host_ready = p_ready, host_build = coalesce(v_build, host_build), host_seen = now(), updated_at = now(), version = version + 1 where id = p_match returning * into v_row;
  else
    update droid_factory_matches set guest_ready = p_ready, guest_build = coalesce(v_build, guest_build), guest_seen = now(), updated_at = now(), version = version + 1 where id = p_match returning * into v_row;
  end if;
  return droid_factory_match_json(v_row);
end;
$$;

create or replace function public.droid_factory_set_arena(p_match uuid, p_arena text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  if p_arena is not null and p_arena not in ('factory','scrapyard','desert','frozen','volcanic','orbital') then raise exception 'DF: Unknown arena.'; end if;
  update droid_factory_matches set arena_id = p_arena, host_ready = false, guest_ready = false, updated_at = now(), version = version + 1
   where id = p_match and host_id = auth.uid() and status = 'waiting'
   returning * into v_row;
  if not found then raise exception 'DF: Only the host can pick the arena before the match.'; end if;
  return droid_factory_match_json(v_row);
end;
$$;

create or replace function public.droid_factory_leave_match(p_match uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row droid_factory_matches;
begin
  select * into v_row from droid_factory_matches where id = p_match for update;
  if not found or (v_row.host_id <> v_uid and v_row.guest_id is distinct from v_uid) then return; end if;
  if v_row.status = 'waiting' then
    if v_row.host_id = v_uid then
      update droid_factory_matches set status = 'cancelled', ended_at = now(), updated_at = now(), version = version + 1 where id = p_match;
    else
      update droid_factory_matches set guest_id = null, guest_name = null, guest_build = null, guest_ready = false, host_ready = false, updated_at = now(), version = version + 1 where id = p_match;
    end if;
  elsif v_row.status = 'active' then
    -- the Edge Function sees this on the next tick and ends the match as a forfeit
    update droid_factory_matches set forfeit_by = v_uid, updated_at = now() where id = p_match and forfeit_by is null;
  end if;
end;
$$;

create or replace function public.droid_factory_my_match_result(p_match uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('result', result, 'reward', reward)
    from droid_factory_match_results where match_id = p_match and user_id = auth.uid();
$$;

-- ----------------------------------------------------------------------------- server only
-- Called by the Edge Function once both players are ready: stores the authoritative
-- starting state and flips the match to active exactly once.
create or replace function public.droid_factory_start_match(p_match uuid, p_state jsonb, p_arena text, p_seed integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  update droid_factory_matches
     set status = 'active', arena_id = p_arena, seed = p_seed, started_at = now(), fight_at = now() + interval '4500 milliseconds',
         updated_at = now(), version = version + 1
   where id = p_match and status = 'waiting' and guest_id is not null and host_ready and guest_ready
   returning * into v_row;
  if not found then return null; end if;
  insert into droid_factory_match_state (match_id, state) values (p_match, p_state)
    on conflict (match_id) do update set state = excluded.state, version = 0, updated_at = now();
  return to_jsonb(v_row);
end;
$$;

-- Pays both players for a finished match. Safe to call more than once: the unique
-- (match_id, user_id) row means each player is paid at most once.
create or replace function public.droid_factory_award_match_rewards(p_match uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_row droid_factory_matches;
  v_uid uuid;
  v_result text;
  v_reward integer;
  v_credits bigint;
  v_inserted integer;
  v_out jsonb := '{}'::jsonb;
  v_opp text;
  s jsonb;
begin
  select * into v_row from droid_factory_matches where id = p_match;
  if not found or v_row.status <> 'finished' then raise exception 'DF: Match is not finished.'; end if;
  foreach v_uid in array array[v_row.host_id, v_row.guest_id] loop
    v_result := case when v_row.winner_id is null then 'draw' when v_row.winner_id = v_uid then 'win' else 'loss' end;
    v_reward := droid_factory_calculate_match_reward('multiplayer', null, null, null, v_result);
    v_opp := case when v_uid = v_row.host_id then v_row.guest_name else v_row.host_name end;
    insert into droid_factory_match_results (match_id, user_id, result, reward, opponent, arena)
      values (p_match, v_uid, v_result, v_reward, v_opp, v_row.arena_id)
      on conflict (match_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted = 1 then
      perform droid_factory_ensure_profile(v_uid);
      update droid_factory_profiles set credits = credits + v_reward, xp = xp + case when v_result = 'win' then 120 else 50 end, updated_at = now()
       where user_id = v_uid returning credits into v_credits;
      s := coalesce((select state -> 'summary' -> v_uid::text from droid_factory_match_state where match_id = p_match), '{}'::jsonb);
      update droid_factory_player_statistics set
        matches = matches + 1, mp_matches = mp_matches + 1,
        wins = wins + (v_result = 'win')::integer, losses = losses + (v_result = 'loss')::integer, draws = draws + (v_result = 'draw')::integer,
        mp_wins = mp_wins + (v_result = 'win')::integer, mp_losses = mp_losses + (v_result = 'loss')::integer,
        kos = kos + (v_result = 'win' and v_row.end_reason = 'ko')::integer,
        damage_dealt = damage_dealt + least(20000, greatest(0, coalesce((s ->> 'damageDealt')::numeric, 0)))::bigint,
        damage_taken = damage_taken + least(20000, greatest(0, coalesce((s ->> 'damageTaken')::numeric, 0)))::bigint,
        shots = shots + least(3000, greatest(0, coalesce((s ->> 'shots')::integer, 0))),
        hits = hits + least(3000, greatest(0, coalesce((s ->> 'hits')::integer, 0))),
        credits_earned = credits_earned + v_reward,
        play_seconds = play_seconds + least(600, greatest(0, extract(epoch from coalesce(v_row.ended_at, now()) - coalesce(v_row.fight_at, now()))::integer)),
        streak = case when v_result = 'win' then streak + 1 else 0 end,
        best_streak = greatest(best_streak, case when v_result = 'win' then streak + 1 else 0 end),
        updated_at = now()
      where user_id = v_uid;
      insert into droid_factory_game_transactions (user_id, kind, amount, balance_after, note, ref)
        values (v_uid, 'reward', v_reward, v_credits, 'Online match ' || v_result, p_match);
    end if;
    select v_out || jsonb_build_object(v_uid::text, jsonb_build_object('result', result, 'reward', reward)) into v_out
      from droid_factory_match_results where match_id = p_match and user_id = v_uid;
  end loop;
  return v_out;
end;
$$;

-- Ends a match (winner decided by the Edge Function's simulation) and pays rewards.
create or replace function public.droid_factory_complete_match(p_match uuid, p_winner uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_row droid_factory_matches;
begin
  select * into v_row from droid_factory_matches where id = p_match for update;
  if not found then raise exception 'DF: Match not found.'; end if;
  if v_row.status = 'active' then
    if p_winner is not null and p_winner <> v_row.host_id and p_winner <> v_row.guest_id then raise exception 'DF: Winner is not in this match.'; end if;
    update droid_factory_matches set status = 'finished', winner_id = p_winner, end_reason = left(p_reason, 20), ended_at = now(), updated_at = now(), version = version + 1
     where id = p_match;
  elsif v_row.status <> 'finished' then
    raise exception 'DF: Match can''t be completed.';
  end if;
  return droid_factory_award_match_rewards(p_match);
end;
$$;

-- ----------------------------------------------------------------------------- permissions
alter table public.droid_factory_items enable row level security;
alter table public.droid_factory_profiles enable row level security;
alter table public.droid_factory_player_inventory enable row level security;
alter table public.droid_factory_droid_builds enable row level security;
alter table public.droid_factory_player_statistics enable row level security;
alter table public.droid_factory_game_transactions enable row level security;
alter table public.droid_factory_solo_matches enable row level security;
alter table public.droid_factory_tournament_progress enable row level security;
alter table public.droid_factory_matches enable row level security;
alter table public.droid_factory_match_state enable row level security;
alter table public.droid_factory_matchmaking_queue enable row level security;
alter table public.droid_factory_match_results enable row level security;

-- Browsers never write tables directly; they may only read their own rows.
revoke all on public.droid_factory_items, public.droid_factory_profiles, public.droid_factory_player_inventory,
  public.droid_factory_droid_builds, public.droid_factory_player_statistics, public.droid_factory_game_transactions,
  public.droid_factory_solo_matches, public.droid_factory_tournament_progress, public.droid_factory_matches,
  public.droid_factory_match_state, public.droid_factory_matchmaking_queue, public.droid_factory_match_results
  from anon, authenticated;
-- The Edge Function (service role) reads match data and saves the live fight state.
grant all on public.droid_factory_items, public.droid_factory_profiles, public.droid_factory_player_inventory,
  public.droid_factory_droid_builds, public.droid_factory_player_statistics, public.droid_factory_game_transactions,
  public.droid_factory_solo_matches, public.droid_factory_tournament_progress, public.droid_factory_matches,
  public.droid_factory_match_state, public.droid_factory_matchmaking_queue, public.droid_factory_match_results
  to service_role;
grant select on public.droid_factory_items, public.droid_factory_profiles, public.droid_factory_player_inventory,
  public.droid_factory_droid_builds, public.droid_factory_player_statistics, public.droid_factory_game_transactions,
  public.droid_factory_solo_matches, public.droid_factory_tournament_progress, public.droid_factory_matches,
  public.droid_factory_match_results
  to authenticated;

drop policy if exists "DF catalog is public" on public.droid_factory_items;
create policy "DF catalog is public" on public.droid_factory_items for select to authenticated using (true);
drop policy if exists "DF own profile" on public.droid_factory_profiles;
create policy "DF own profile" on public.droid_factory_profiles for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own inventory" on public.droid_factory_player_inventory;
create policy "DF own inventory" on public.droid_factory_player_inventory for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own builds" on public.droid_factory_droid_builds;
create policy "DF own builds" on public.droid_factory_droid_builds for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own statistics" on public.droid_factory_player_statistics;
create policy "DF own statistics" on public.droid_factory_player_statistics for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own transactions" on public.droid_factory_game_transactions;
create policy "DF own transactions" on public.droid_factory_game_transactions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own solo matches" on public.droid_factory_solo_matches;
create policy "DF own solo matches" on public.droid_factory_solo_matches for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF own tournament" on public.droid_factory_tournament_progress;
create policy "DF own tournament" on public.droid_factory_tournament_progress for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "DF match players" on public.droid_factory_matches;
create policy "DF match players" on public.droid_factory_matches for select to authenticated
  using (host_id = (select auth.uid()) or guest_id = (select auth.uid()));
drop policy if exists "DF own results" on public.droid_factory_match_results;
create policy "DF own results" on public.droid_factory_match_results for select to authenticated using (user_id = (select auth.uid()));
-- droid_factory_match_state and droid_factory_matchmaking_queue have no policies: service role only.

-- Player-callable functions
do $$
declare f text;
begin
  foreach f in array array[
    'droid_factory_get_profile()', 'droid_factory_set_display_name(text)',
    'droid_factory_purchase_item(text)', 'droid_factory_upgrade_component(text)',
    'droid_factory_save_build(uuid, jsonb)', 'droid_factory_delete_build(uuid)', 'droid_factory_set_active_build(uuid)',
    'droid_factory_equip_component(uuid, text, text)',
    'droid_factory_start_solo_match(text, text)', 'droid_factory_complete_solo_match(uuid, text, jsonb)',
    'droid_factory_start_tournament(integer, jsonb)', 'droid_factory_save_tournament(jsonb)', 'droid_factory_abandon_tournament()',
    'droid_factory_create_public_match(text, uuid, text)', 'droid_factory_create_private_match(text, uuid, text)',
    'droid_factory_join_private_match(text, text, uuid)', 'droid_factory_join_public_match(uuid, text, uuid)',
    'droid_factory_list_public_matches()', 'droid_factory_enqueue(text, uuid)', 'droid_factory_queue_status()', 'droid_factory_dequeue()',
    'droid_factory_get_match(uuid)', 'droid_factory_heartbeat(uuid)', 'droid_factory_set_player_ready(uuid, boolean, uuid)',
    'droid_factory_set_arena(uuid, text)', 'droid_factory_leave_match(uuid)', 'droid_factory_my_match_result(uuid)',
    'droid_factory_calculate_match_reward(text, text, integer, integer, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Internal and server-only functions: never callable from a browser.
  foreach f in array array[
    'droid_factory_ensure_profile(uuid)', 'droid_factory_clean_build(uuid, jsonb)', 'droid_factory_cleanup()',
    'droid_factory_build_snapshot(uuid, uuid)', 'droid_factory_leave_all(uuid)', 'droid_factory_create_match(text, text, uuid, text)',
    'droid_factory_join(droid_factory_matches, text, uuid)',
    'droid_factory_start_match(uuid, jsonb, text, integer)', 'droid_factory_award_match_rewards(uuid)',
    'droid_factory_complete_match(uuid, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ----------------------------------------------------------------------------- realtime
-- Lobby updates: the match row is pushed to its two players (RLS applies).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'droid_factory_matches') then
    alter publication supabase_realtime add table public.droid_factory_matches;
  end if;
end $$;

-- In-match broadcast channel "df-match:<match id>": only that match's two players may
-- join, send their pose, and receive the server's results.
drop policy if exists "Droid Factory match players receive" on realtime.messages;
create policy "Droid Factory match players receive" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select realtime.topic()) like 'df-match:%'
    and exists (
      select 1 from public.droid_factory_matches m
       where 'df-match:' || m.id::text = (select realtime.topic())
         and (m.host_id = (select auth.uid()) or m.guest_id = (select auth.uid()))
    )
  );

drop policy if exists "Droid Factory match players send" on realtime.messages;
create policy "Droid Factory match players send" on realtime.messages
  for insert to authenticated with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select realtime.topic()) like 'df-match:%'
    and exists (
      select 1 from public.droid_factory_matches m
       where 'df-match:' || m.id::text = (select realtime.topic())
         and (m.host_id = (select auth.uid()) or m.guest_id = (select auth.uid()))
    )
  );
