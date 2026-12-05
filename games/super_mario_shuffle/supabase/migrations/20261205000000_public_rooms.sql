-- Public rooms for Super Mario Shuffle multiplayer (also included in supabase/schema.sql).
alter table public.game_rooms add column if not exists is_public boolean not null default false;
create index if not exists game_rooms_public_waiting_idx
  on public.game_rooms (created_at desc) where is_public and status = 'waiting' and guest_player_id is null;
