-- =====================================================================
-- 0026 — CONTENT CONTROL CENTER
-- New tables for the two content modules that had no home yet
-- (Upcoming Events, Promotional Content) + ordering columns for the
-- Featured Tournaments / Featured Players managers. Everything else
-- (Arena Hero = homepage_settings, Player of the Month / Featured
-- Players = featured_players, Featured Tournaments = tournaments.featured)
-- already exists and is reused. Content is super-admin managed.
-- Additive + idempotent.
-- =====================================================================

-- ordering for featured selections
alter table public.tournaments add column if not exists featured_order int;
alter table public.featured_players add column if not exists sort_order int;

-- ---- Upcoming Events -------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  image_url text,
  starts_at timestamptz,
  location text,
  is_online boolean not null default true,
  cta_label text,
  cta_href text,
  tournament_id text references public.tournaments(id) on delete set null,
  is_active boolean not null default true,
  sort_order int,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_active_idx on public.events(is_active);

alter table public.events enable row level security;

drop policy if exists "events read" on public.events;
create policy "events read" on public.events
  for select using (is_active or public.is_admin());

drop policy if exists "events admin write" on public.events;
create policy "events admin write" on public.events
  for all using (public.is_super_admin()) with check (public.is_super_admin());

drop trigger if exists events_updated_at on public.events;
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

-- ---- Promotional Content --------------------------------------------
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  image_url text,
  cta_label text,
  cta_href text,
  is_active boolean not null default true,
  sort_order int,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists promotions_active_idx on public.promotions(is_active);

alter table public.promotions enable row level security;

drop policy if exists "promotions read" on public.promotions;
create policy "promotions read" on public.promotions
  for select using (
    (
      is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
    or public.is_admin()
  );

drop policy if exists "promotions admin write" on public.promotions;
create policy "promotions admin write" on public.promotions
  for all using (public.is_super_admin()) with check (public.is_super_admin());

drop trigger if exists promotions_updated_at on public.promotions;
create trigger promotions_updated_at before update on public.promotions
  for each row execute function public.set_updated_at();

notify pgrst, 'reload schema';
