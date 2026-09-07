-- =====================================================================
-- G2X — Migration 0016: GAMING PLATFORM EXPANSION
-- Adds the competitive-gaming layer ON TOP of the existing marketplace.
--   • Super Admin role (additive boolean, no enum surgery)
--   • Player profile fields (state)
--   • tournaments, registrations, matches (fixtures), ledger (finance)
--   • homepage management + featured players
--   • community + tournament chat
--   • standings function (real football-style, computed from results)
--   • Row Level Security throughout
--
-- 100% ADDITIVE + IDEMPOTENT. Creates only NEW tables/columns/policies.
-- Does NOT touch profiles-role, listings, orders, payments or any
-- existing marketplace data. Safe to run on the live database.
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ROLES — Super Admin (spec §23). Added as a boolean so we never have
--    to alter the existing user_role enum (avoids transaction hazards and
--    keeps every existing admin page working unchanged). A Super Admin is
--    simply an admin (role='admin') with is_super_admin = true.
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists is_super_admin boolean not null default false;
alter table public.profiles add column if not exists state text;

-- Is the current user a Super Admin?  SECURITY DEFINER bypasses RLS.
create or replace function public.is_super_admin()
returns boolean language sql security definer stable
set search_path = public as $$
  select exists(
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_super_admin = true
  );
$$;

-- ---------------------------------------------------------------------
-- 2. TOURNAMENTS (spec §7, §8, §9, §32). Games reuse the existing
--    public.games table so the system is multi-game from day one.
-- ---------------------------------------------------------------------
create sequence if not exists public.tournament_ref_seq start 1001;

create table if not exists public.tournaments (
  id text primary key default ('G2X-' || nextval('public.tournament_ref_seq')::text),
  slug text unique,
  name text not null,
  game_slug text references public.games(slug),
  description text,
  poster_url text,
  banner_url text,
  region text,
  country text,
  state text,
  -- cup | league | championship | qualifier | custom
  type text not null default 'cup',
  -- single_elim | double_elim | round_robin | group_knockout | league | swiss | custom
  format text not null default 'league',
  max_players int not null default 32,
  min_players int not null default 2,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  registration_fee integer not null default 0,      -- 0 = free tournament
  prize_pool integer,
  -- cash | trophy | medal | gift | free_entry | sponsor | multiple | custom
  prize_type text default 'cash',
  prize_description text,
  rules text,
  eligibility text,
  contact_info text,
  assigned_admin_id uuid references public.profiles(id) on delete set null,
  -- public | unlisted | private
  visibility text not null default 'public',
  -- DRAFT | UPCOMING | REGISTRATION_OPEN | REGISTRATION_CLOSED | LIVE | COMPLETED | CANCELLED
  status text not null default 'DRAFT',
  -- Scoring + tiebreakers (real football-style, configurable — spec §10)
  points_win int not null default 3,
  points_draw int not null default 1,
  points_loss int not null default 0,
  tiebreakers jsonb not null default '["points","goal_difference","goals_for","head_to_head"]',
  -- Optional championship chaining (spec §20) — an optional feeder structure
  parent_tournament_id text references public.tournaments(id) on delete set null,
  featured boolean not null default false,
  allow_simultaneous boolean not null default false, -- spec §7 participation rule
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tournaments_status_idx on public.tournaments(status);
create index if not exists tournaments_game_idx on public.tournaments(game_slug);
create index if not exists tournaments_admin_idx on public.tournaments(assigned_admin_id);

drop trigger if exists tournaments_updated_at on public.tournaments;
create trigger tournaments_updated_at before update on public.tournaments
  for each row execute function public.set_updated_at();

-- Is the current user allowed to manage this tournament?
-- Super Admin (all) OR the assigned admin for THIS tournament (spec §22).
create or replace function public.can_manage_tournament(tid text)
returns boolean language sql security definer stable
set search_path = public as $$
  select public.is_super_admin() or exists(
    select 1 from public.tournaments t
    where t.id = tid and t.assigned_admin_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- 3. REGISTRATIONS (spec §14, §15). Feeds tournament finance (spec §27).
-- ---------------------------------------------------------------------
create table if not exists public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id text not null references public.tournaments(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  registration_fee integer not null default 0,
  amount_paid integer not null default 0,
  payment_reference text,
  receipt_url text,
  payment_date timestamptz,
  -- none (free) | pending | submitted | under_review | confirmed | rejected
  payment_status text not null default 'none',
  -- pending | confirmed | rejected | withdrawn
  status text not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  seed int,
  created_at timestamptz not null default now(),
  unique (tournament_id, player_id)
);
create index if not exists treg_tournament_idx on public.tournament_registrations(tournament_id);
create index if not exists treg_player_idx on public.tournament_registrations(player_id);

-- ---------------------------------------------------------------------
-- 4. MATCHES / FIXTURES (spec §11, §12). Results drive standings + stats.
-- ---------------------------------------------------------------------
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id text not null references public.tournaments(id) on delete cascade,
  round int not null default 1,          -- matchday / round number
  stage text,                            -- 'group', 'quarter', 'semi', 'final', etc.
  bracket_slot text,                     -- for knockout progression
  home_id uuid references public.profiles(id) on delete set null,
  away_id uuid references public.profiles(id) on delete set null,
  home_score int,
  away_score int,
  scheduled_at timestamptz,
  -- scheduled | live | completed | walkover | cancelled
  status text not null default 'scheduled',
  winner_id uuid references public.profiles(id) on delete set null,
  notes text,
  evidence_url text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists matches_tournament_idx on public.matches(tournament_id);
create index if not exists matches_round_idx on public.matches(tournament_id, round);

drop trigger if exists matches_updated_at on public.matches;
create trigger matches_updated_at before update on public.matches
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. TOURNAMENT LEDGER — manual income & expenses (spec §27, §28).
--    Registration revenue is computed from confirmed registrations;
--    this ledger holds sponsorships (income) and costs (expenses).
-- ---------------------------------------------------------------------
create table if not exists public.tournament_ledger (
  id uuid primary key default gen_random_uuid(),
  tournament_id text not null references public.tournaments(id) on delete cascade,
  direction text not null default 'expense',   -- income | expense
  category text,                               -- trophy | prize | venue | ads | admin | logistics | sponsorship | other
  description text,
  amount integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tledger_tournament_idx on public.tournament_ledger(tournament_id);

-- ---------------------------------------------------------------------
-- 6. HOMEPAGE MANAGEMENT + FEATURED PLAYERS (spec §3, §21).
-- ---------------------------------------------------------------------
create table if not exists public.homepage_settings (
  id int primary key default 1,
  banner_title text,
  banner_description text,
  banner_image_url text,
  banner_cta_label text,
  banner_cta_href text,
  featured_tournament_id text references public.tournaments(id) on delete set null,
  show_tournaments boolean not null default true,
  show_live boolean not null default true,
  show_players boolean not null default true,
  show_rankings boolean not null default true,
  show_marketplace boolean not null default true,
  show_winners boolean not null default true,
  show_events boolean not null default true,
  show_community boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint homepage_settings_singleton check (id = 1)
);
insert into public.homepage_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.featured_players (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.profiles(id) on delete cascade,
  title text,                    -- e.g. 'Player of the Month'
  game_slug text references public.games(slug),
  achievement text,
  description text,
  image_url text,
  tournament_id text references public.tournaments(id) on delete set null,
  featured_until timestamptz,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists featured_players_active_idx on public.featured_players(is_active);

-- ---------------------------------------------------------------------
-- 7. CHAT — global community + per-tournament (spec §13).
-- ---------------------------------------------------------------------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'global',              -- global | tournament
  tournament_id text references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_scope_idx on public.chat_messages(scope, tournament_id, created_at);

-- ---------------------------------------------------------------------
-- 8. STANDINGS FUNCTION (spec §10) — real football-style league table,
--    computed live from COMPLETED match results. Never faked.
-- ---------------------------------------------------------------------
create or replace function public.tournament_standings(tid text)
returns table (
  player_id uuid,
  display_name text,
  username text,
  avatar_url text,
  played int,
  wins int,
  draws int,
  losses int,
  goals_for int,
  goals_against int,
  goal_difference int,
  points int
) language sql stable set search_path = public as $$
  with cfg as (
    select points_win, points_draw, points_loss from public.tournaments where id = tid
  ),
  -- Every confirmed participant starts on zero so the table shows everyone.
  parts as (
    select r.player_id
    from public.tournament_registrations r
    where r.tournament_id = tid and r.status = 'confirmed'
  ),
  -- One row per player per completed match (home + away unioned).
  results as (
    select m.home_id as pid, m.home_score as gf, m.away_score as ga
    from public.matches m
    where m.tournament_id = tid and m.status = 'completed'
      and m.home_id is not null and m.home_score is not null and m.away_score is not null
    union all
    select m.away_id as pid, m.away_score as gf, m.home_score as ga
    from public.matches m
    where m.tournament_id = tid and m.status = 'completed'
      and m.away_id is not null and m.home_score is not null and m.away_score is not null
  ),
  agg as (
    select
      p.player_id as pid,
      count(r.pid)::int as played,
      coalesce(sum((r.gf > r.ga)::int),0)::int as wins,
      coalesce(sum((r.gf = r.ga)::int),0)::int as draws,
      coalesce(sum((r.gf < r.ga)::int),0)::int as losses,
      coalesce(sum(r.gf),0)::int as goals_for,
      coalesce(sum(r.ga),0)::int as goals_against
    from parts p
    left join results r on r.pid = p.player_id
    group by p.player_id
  )
  select
    a.pid,
    pr.display_name,
    pr.username,
    pr.avatar_url,
    a.played, a.wins, a.draws, a.losses,
    a.goals_for, a.goals_against,
    (a.goals_for - a.goals_against) as goal_difference,
    (a.wins * cfg.points_win + a.draws * cfg.points_draw + a.losses * cfg.points_loss) as points
  from agg a
  cross join cfg
  left join public.profiles pr on pr.id = a.pid
  order by points desc, goal_difference desc, goals_for desc;
$$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.tournaments               enable row level security;
alter table public.tournament_registrations  enable row level security;
alter table public.matches                    enable row level security;
alter table public.tournament_ledger          enable row level security;
alter table public.homepage_settings          enable row level security;
alter table public.featured_players           enable row level security;
alter table public.chat_messages              enable row level security;

-- TOURNAMENTS: public sees non-draft public ones; managers manage theirs.
drop policy if exists "tournaments public read" on public.tournaments;
create policy "tournaments public read" on public.tournaments
  for select using (visibility = 'public' and status <> 'DRAFT');
drop policy if exists "tournaments manager read" on public.tournaments;
create policy "tournaments manager read" on public.tournaments
  for select using (public.can_manage_tournament(id));
drop policy if exists "tournaments super insert" on public.tournaments;
create policy "tournaments super insert" on public.tournaments
  for insert with check (public.is_super_admin());
drop policy if exists "tournaments manager update" on public.tournaments;
create policy "tournaments manager update" on public.tournaments
  for update using (public.can_manage_tournament(id)) with check (public.can_manage_tournament(id));
drop policy if exists "tournaments super delete" on public.tournaments;
create policy "tournaments super delete" on public.tournaments
  for delete using (public.is_super_admin());

-- REGISTRATIONS: player sees/creates own; managers manage their tournament's.
drop policy if exists "treg player read own" on public.tournament_registrations;
create policy "treg player read own" on public.tournament_registrations
  for select using (auth.uid() = player_id);
drop policy if exists "treg manager read" on public.tournament_registrations;
create policy "treg manager read" on public.tournament_registrations
  for select using (public.can_manage_tournament(tournament_id));
drop policy if exists "treg player insert own" on public.tournament_registrations;
create policy "treg player insert own" on public.tournament_registrations
  for insert with check (auth.uid() = player_id);
drop policy if exists "treg player update own" on public.tournament_registrations;
create policy "treg player update own" on public.tournament_registrations
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);
drop policy if exists "treg manager update" on public.tournament_registrations;
create policy "treg manager update" on public.tournament_registrations
  for update using (public.can_manage_tournament(tournament_id))
  with check (public.can_manage_tournament(tournament_id));

-- MATCHES: publicly readable (fixtures/results); managed by tournament admins.
drop policy if exists "matches public read" on public.matches;
create policy "matches public read" on public.matches
  for select using (true);
drop policy if exists "matches manager write" on public.matches;
create policy "matches manager write" on public.matches
  for all using (public.can_manage_tournament(tournament_id))
  with check (public.can_manage_tournament(tournament_id));

-- LEDGER: only managers / super admin (finance is private, spec §26/§29).
drop policy if exists "tledger manager all" on public.tournament_ledger;
create policy "tledger manager all" on public.tournament_ledger
  for all using (public.can_manage_tournament(tournament_id))
  with check (public.can_manage_tournament(tournament_id));

-- HOMEPAGE SETTINGS: readable by all; only Super Admin writes.
drop policy if exists "homepage read" on public.homepage_settings;
create policy "homepage read" on public.homepage_settings
  for select using (true);
drop policy if exists "homepage super write" on public.homepage_settings;
create policy "homepage super write" on public.homepage_settings
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- FEATURED PLAYERS: readable by all; only Super Admin writes.
drop policy if exists "featured read" on public.featured_players;
create policy "featured read" on public.featured_players
  for select using (true);
drop policy if exists "featured super write" on public.featured_players;
create policy "featured super write" on public.featured_players
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- CHAT: global readable by anyone; tournament chat by that tournament's
-- confirmed participants or its managers. Anyone signed in can post to the
-- global room; tournament posts require participation/management.
drop policy if exists "chat read" on public.chat_messages;
create policy "chat read" on public.chat_messages
  for select using (
    scope = 'global'
    or public.can_manage_tournament(tournament_id)
    or exists (
      select 1 from public.tournament_registrations r
      where r.tournament_id = chat_messages.tournament_id
        and r.player_id = auth.uid() and r.status = 'confirmed'
    )
  );
drop policy if exists "chat insert" on public.chat_messages;
create policy "chat insert" on public.chat_messages
  for insert with check (
    auth.uid() = user_id and (
      scope = 'global'
      or public.can_manage_tournament(tournament_id)
      or exists (
        select 1 from public.tournament_registrations r
        where r.tournament_id = chat_messages.tournament_id
          and r.player_id = auth.uid() and r.status = 'confirmed'
      )
    )
  );

-- =====================================================================
-- REALTIME (chat + live results). Safe if already added.
-- =====================================================================
do $$ begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null; when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null; when others then null; end $$;

-- =====================================================================
-- DONE — Gaming Platform layer installed alongside the marketplace.
-- =====================================================================
