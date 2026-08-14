-- =====================================================================
-- GM Marketplace — Migration 0001: Foundation
-- profiles, games, listings, listing_images, favorites
-- + Row Level Security (RLS) + auto-profile trigger + game seed
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

-- ---------- ENUMS ----------
do $$ begin
  create type user_role as enum ('user', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type listing_status as enum
    ('DRAFT','PENDING_REVIEW','APPROVED','REJECTED','ACTIVE','SOLD','SUSPENDED','REMOVED');
exception when duplicate_object then null; end $$;

-- ---------- HELPER: keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  country text,
  phone text,                       -- private; never exposed publicly
  role user_role not null default 'user',
  is_suspended boolean not null default false,
  rating numeric(2,1) not null default 0,
  completed_transactions int not null default 0,
  created_at timestamptz not null default now()
);

-- Auto-create a profile whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)),
    split_part(new.email,'@',1) || '_' || substr(new.id::text,1,4)
  );
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- GAMES ----------
create table if not exists public.games (
  slug text primary key,
  name text not null,
  icon text,
  blurb text,
  attributes jsonb not null default '[]',   -- flexible per-game attribute keys
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- LISTINGS ----------
create sequence if not exists public.listing_ref_seq start 10001;

create table if not exists public.listings (
  id text primary key default ('TG-' || nextval('public.listing_ref_seq')::text),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  game_slug text not null references public.games(slug),
  title text not null,
  price integer not null check (price >= 0),
  platform text,
  description text,
  attributes jsonb not null default '{}',
  status listing_status not null default 'PENDING_REVIEW',
  verified boolean not null default false,
  featured boolean not null default false,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listings_game_idx on public.listings(game_slug);
create index if not exists listings_status_idx on public.listings(status);
create index if not exists listings_seller_idx on public.listings(seller_id);

drop trigger if exists listings_updated_at on public.listings;
create trigger listings_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

-- ---------- LISTING IMAGES ----------
create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists listing_images_listing_idx on public.listing_images(listing_id);

-- ---------- FAVORITES ----------
create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ---------- HELPER: is current user an admin? ----------
-- Defined after profiles exists. SECURITY DEFINER bypasses RLS (avoids recursion).
create or replace function public.is_admin()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles       enable row level security;
alter table public.games          enable row level security;
alter table public.listings       enable row level security;
alter table public.listing_images enable row level security;
alter table public.favorites      enable row level security;

-- PROFILES: readable by all (seller info), editable only by owner
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles
  for select using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- GAMES: readable by all, managed by admins
drop policy if exists "games readable" on public.games;
create policy "games readable" on public.games
  for select using (true);
drop policy if exists "games admin manage" on public.games;
create policy "games admin manage" on public.games
  for all using (public.is_admin()) with check (public.is_admin());

-- LISTINGS: public sees live ones; sellers manage own; admins manage all
drop policy if exists "listings public live" on public.listings;
create policy "listings public live" on public.listings
  for select using (status in ('APPROVED','ACTIVE','SOLD'));
drop policy if exists "listings seller read own" on public.listings;
create policy "listings seller read own" on public.listings
  for select using (auth.uid() = seller_id);
drop policy if exists "listings seller insert own" on public.listings;
create policy "listings seller insert own" on public.listings
  for insert with check (auth.uid() = seller_id);
drop policy if exists "listings seller update own" on public.listings;
create policy "listings seller update own" on public.listings
  for update using (auth.uid() = seller_id) with check (auth.uid() = seller_id);
drop policy if exists "listings admin all" on public.listings;
create policy "listings admin all" on public.listings
  for all using (public.is_admin()) with check (public.is_admin());

-- LISTING IMAGES: visible with their listing; managed by listing owner
drop policy if exists "images readable" on public.listing_images;
create policy "images readable" on public.listing_images
  for select using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and (l.status in ('APPROVED','ACTIVE','SOLD')
             or l.seller_id = auth.uid()
             or public.is_admin())
    )
  );
drop policy if exists "images owner manage" on public.listing_images;
create policy "images owner manage" on public.listing_images
  for all using (
    exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid())
  ) with check (
    exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid())
  );

-- FAVORITES: users see & manage only their own
drop policy if exists "favorites own" on public.favorites;
create policy "favorites own" on public.favorites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =====================================================================
-- SEED GAMES
-- =====================================================================
insert into public.games (slug, name, icon, blurb, attributes, sort_order) values
  ('efootball','eFootball','⚽','Elite squads, top-rated players and stacked accounts.',
   '["Overall Rating","Account Level","Featured Players","Coins","GP"]', 1),
  ('pubg','PUBG','🎯','Ranked accounts, rare skins and loaded loadouts.',
   '["Account Level","Rank","Skins","Region","Weapons"]', 2)
on conflict (slug) do nothing;
