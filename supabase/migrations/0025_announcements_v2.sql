-- =====================================================================
-- 0025 — ANNOUNCEMENTS v2
-- Upgrades the announcements table (0024) into the full spec:
-- scope (global | tournament), optional image, schedule (publish_at),
-- expiry (expire_at), draft/published status. Status shown to the user is
-- DERIVED (draft / scheduled / active / expired) — we only store the raw
-- status + the two timestamps.
--   • Global announcements  -> super admin only (platform-wide).
--   • Tournament announcements -> that tournament's manager (super or assigned).
-- Additive + idempotent.
-- =====================================================================

alter table public.announcements add column if not exists image_url text;
alter table public.announcements add column if not exists scope text not null default 'global';
alter table public.announcements add column if not exists tournament_id text references public.tournaments(id) on delete cascade;
alter table public.announcements add column if not exists status text not null default 'published';
alter table public.announcements add column if not exists publish_at timestamptz;
alter table public.announcements add column if not exists expire_at timestamptz;
alter table public.announcements add column if not exists updated_at timestamptz not null default now();

-- Backfill status from the legacy is_published flag (kept for compatibility).
update public.announcements set status = case when is_published then 'published' else 'draft' end
where status is null or status = '';

create index if not exists announcements_scope_idx on public.announcements(scope);
create index if not exists announcements_tournament_idx on public.announcements(tournament_id);

-- keep updated_at fresh
drop trigger if exists announcements_updated_at on public.announcements;
create trigger announcements_updated_at before update on public.announcements
  for each row execute function public.set_updated_at();

-- ---- RLS ----------------------------------------------------------
-- Public read: published, within its schedule/expiry window. Admins read all.
drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements
  for select using (
    (
      status = 'published'
      and (publish_at is null or publish_at <= now())
      and (expire_at is null or expire_at > now())
    )
    or public.is_admin()
  );

-- Write: global -> super admin; tournament -> that tournament's manager.
drop policy if exists "announcements admin insert" on public.announcements;
create policy "announcements admin insert" on public.announcements
  for insert with check (
    (scope = 'global' and public.is_super_admin())
    or (scope = 'tournament' and tournament_id is not null and public.can_manage_tournament(tournament_id))
  );

drop policy if exists "announcements admin update" on public.announcements;
create policy "announcements admin update" on public.announcements
  for update using (
    (scope = 'global' and public.is_super_admin())
    or (scope = 'tournament' and tournament_id is not null and public.can_manage_tournament(tournament_id))
  );

drop policy if exists "announcements admin delete" on public.announcements;
create policy "announcements admin delete" on public.announcements
  for delete using (
    (scope = 'global' and public.is_super_admin())
    or (scope = 'tournament' and tournament_id is not null and public.can_manage_tournament(tournament_id))
  );

notify pgrst, 'reload schema';
