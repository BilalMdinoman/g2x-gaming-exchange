-- =====================================================================
-- 0027 — GAMING PROFILE FIELDS + PER-GAME IDENTITIES
-- Extends the ONE profile record (no second identity system) with the
-- gaming-profile fields the design already shows, and adds a scalable
-- per-game identity table (G2X is not eFootball-only).
-- All of this is PUBLIC gaming identity. Bank/payment stays in the private
-- payout_details table (unchanged). Additive + idempotent.
-- =====================================================================

alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists play_style text;
alter table public.profiles add column if not exists favourite_team text;
alter table public.profiles add column if not exists social_x text;
alter table public.profiles add column if not exists social_facebook text;
alter table public.profiles add column if not exists social_instagram text;
alter table public.profiles add column if not exists social_youtube text;
alter table public.profiles add column if not exists social_tiktok text;

-- Per-game in-game identity (eFootball username, PUBG player ID, etc.).
create table if not exists public.player_game_ids (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  game_slug text not null references public.games(slug),
  in_game_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, game_slug)
);
create index if not exists player_game_ids_player_idx on public.player_game_ids(player_id);

alter table public.player_game_ids enable row level security;

-- Public gaming identity → readable by anyone.
drop policy if exists "game ids public read" on public.player_game_ids;
create policy "game ids public read" on public.player_game_ids
  for select using (true);

-- Only the owner can manage their own game IDs.
drop policy if exists "game ids owner write" on public.player_game_ids;
create policy "game ids owner write" on public.player_game_ids
  for all using (player_id = auth.uid()) with check (player_id = auth.uid());

drop trigger if exists player_game_ids_updated_at on public.player_game_ids;
create trigger player_game_ids_updated_at before update on public.player_game_ids
  for each row execute function public.set_updated_at();

notify pgrst, 'reload schema';
