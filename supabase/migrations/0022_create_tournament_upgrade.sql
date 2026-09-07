-- =====================================================================
-- 0022_create_tournament_upgrade.sql
-- Powers the upgraded Create Tournament experience (dynamic, multi-game).
-- 100% ADDITIVE + IDEMPOTENT. Nothing is renamed or removed, so every
-- existing tournament keeps working via column defaults.
--   • settings  jsonb  → game/format-specific match settings + chat flag
--                        (legs, match_duration, extra_time, penalties,
--                         number_of_matches, kill_points, placement_scoring…)
--                        Scalable: new games add keys here, never columns.
--   • richer location model (online / offline / hybrid)
--   • prizes jsonb (structured distribution) — normally from 0020; created
--     here too (if not exists) so the distribution editor works even if
--     0020 hasn't been applied yet.
-- Run AFTER 0016. Independent of 0020/0021.
-- =====================================================================

alter table public.tournaments
  add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.tournaments
  add column if not exists location_type text not null default 'online'; -- online | offline | hybrid

alter table public.tournaments add column if not exists city text;
alter table public.tournaments add column if not exists venue text;
alter table public.tournaments add column if not exists server_region text;

-- Structured prize distribution [{ position, amount, label }]. Reused from
-- 0020_prize_claims.sql; added here idempotently so it's always present.
alter table public.tournaments add column if not exists prizes jsonb;

-- Make the new columns queryable immediately.
notify pgrst, 'reload schema';
