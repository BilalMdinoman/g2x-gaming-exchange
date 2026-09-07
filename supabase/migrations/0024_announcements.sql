-- =====================================================================
-- 0024 — ANNOUNCEMENTS
-- Platform announcements written by admins, shown to users. Backs the
-- "Add Announcement" quick action + the public /announcements page.
-- Additive + idempotent.
-- =====================================================================

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid references public.profiles(id) on delete set null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists announcements_created_idx on public.announcements(created_at desc);

alter table public.announcements enable row level security;

-- Everyone reads published ones; admins read all (incl. drafts).
drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements
  for select using (is_published or public.is_admin());

-- Only admins write.
drop policy if exists "announcements admin insert" on public.announcements;
create policy "announcements admin insert" on public.announcements
  for insert with check (public.is_admin());

drop policy if exists "announcements admin update" on public.announcements;
create policy "announcements admin update" on public.announcements
  for update using (public.is_admin());

drop policy if exists "announcements admin delete" on public.announcements;
create policy "announcements admin delete" on public.announcements
  for delete using (public.is_admin());

notify pgrst, 'reload schema';
