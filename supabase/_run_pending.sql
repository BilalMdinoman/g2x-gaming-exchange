-- G2X PENDING MIGRATIONS — run in Supabase SQL Editor, in order.
-- 0020..0032 (0022 already applied). Additive + idempotent.

-- ===================== 0020_prize_claims =====================
-- =====================================================================
-- G2X — Migration 0020: PRIZE RULES + PRIZE CLAIMS + PAYOUTS (spec §17-19)
-- Adds the real winner-prize-claim flow on top of the gaming platform.
--   • tournaments.prizes  — configurable 1st/2nd/3rd (etc.) breakdown (jsonb)
--   • prize_claims        — a winner's payout claim (bank details + status)
--   • tournament_prizes() — resolved prize table (falls back to prize_pool→1st)
--   • get_my_prize()      — the caller's eligible prize for a COMPLETED cup
--   • claim_prize()       — winner submits payout details → 'pending'
--   • mark_prize_paid()   — manager marks paid (reference + proof) → notifies
--   • reject_prize_claim()— manager rejects a claim → notifies
--
-- 100% ADDITIVE + IDEMPOTENT. Depends on 0016 (gaming) + 0011 (notify_*).
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

-- ---- 1. Prize breakdown on the tournament (spec §17) ----------------
-- Array of { "position": 1, "amount": 20000, "label": "1st Place" }.
-- Empty [] means "use prize_pool for 1st place only" (see tournament_prizes).
alter table public.tournaments
  add column if not exists prizes jsonb not null default '[]'::jsonb;

-- ---- 2. Prize claims -------------------------------------------------
create table if not exists public.prize_claims (
  id uuid primary key default gen_random_uuid(),
  tournament_id text not null references public.tournaments(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  position int not null,
  amount integer not null default 0,
  account_name text,
  bank_name text,
  account_number text,
  phone text,
  -- pending | paid | rejected
  status text not null default 'pending',
  reference text,
  proof_url text,
  note text,
  paid_by uuid references public.profiles(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, player_id)
);
create index if not exists prize_claims_tournament_idx on public.prize_claims(tournament_id);
create index if not exists prize_claims_player_idx on public.prize_claims(player_id);
create index if not exists prize_claims_status_idx on public.prize_claims(status);

drop trigger if exists prize_claims_updated_at on public.prize_claims;
create trigger prize_claims_updated_at before update on public.prize_claims
  for each row execute function public.set_updated_at();

-- ---- 3. Resolved prize table for a tournament -----------------------
-- Reads tournaments.prizes; if empty, falls back to a single cash prize
-- (prize_pool → 1st place) so a simple tournament still pays out.
create or replace function public.tournament_prizes(p_tid text)
returns table ("position" int, amount int, label text)
language plpgsql stable set search_path = public as $$
declare t record;
begin
  select prizes, prize_pool, prize_type into t from public.tournaments where id = p_tid;
  if t is null then return; end if;

  if jsonb_typeof(t.prizes) = 'array' and jsonb_array_length(t.prizes) > 0 then
    return query
      select (e->>'position')::int,
             coalesce((e->>'amount')::int, 0),
             coalesce(e->>'label', 'Prize')
      from jsonb_array_elements(t.prizes) e
      order by (e->>'position')::int;
  elsif coalesce(t.prize_type, 'cash') = 'cash' and coalesce(t.prize_pool, 0) > 0 then
    return query select 1, t.prize_pool, '1st Place';
  end if;
end; $$;

-- ---- 4. The caller's eligible prize for a COMPLETED tournament ------
-- Final ranking = tournament_standings order. A player is eligible if their
-- rank matches a prize position. Also reports any existing claim.
create or replace function public.get_my_prize(p_tid text)
returns table ("position" int, amount int, label text, claim_id uuid, claim_status text)
language plpgsql security definer stable set search_path = public as $$
declare v_uid uuid := auth.uid(); v_status text;
begin
  if v_uid is null then return; end if;
  select status into v_status from public.tournaments where id = p_tid;
  if v_status is distinct from 'COMPLETED' then return; end if;

  return query
  with ranked as (
    select s.player_id,
           row_number() over (order by s.points desc, s.goal_difference desc, s.goals_for desc) as pos
    from public.tournament_standings(p_tid) s
  ),
  pz as (select * from public.tournament_prizes(p_tid)),
  mine as (
    select p.position, p.amount, p.label
    from ranked r
    join pz p on p.position = r.pos
    where r.player_id = v_uid
  )
  select m.position, m.amount, m.label, c.id, c.status
  from mine m
  left join public.prize_claims c on c.tournament_id = p_tid and c.player_id = v_uid;
end; $$;

-- ---- 5. Winner submits a payout claim ------------------------------
-- Recomputes eligibility server-side (never trusts the client for amount).
create or replace function public.claim_prize(
  p_tid text,
  p_account_name text,
  p_bank_name text,
  p_account_number text,
  p_phone text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_pos int; v_amount int; v_id uuid; v_name text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  select position, amount into v_pos, v_amount
  from public.get_my_prize(p_tid) limit 1;
  if v_pos is null then raise exception 'You are not eligible to claim a prize for this tournament'; end if;

  if exists (select 1 from public.prize_claims where tournament_id = p_tid and player_id = v_uid) then
    raise exception 'You have already submitted a claim for this tournament';
  end if;

  insert into public.prize_claims
    (tournament_id, player_id, position, amount, account_name, bank_name, account_number, phone)
  values
    (p_tid, v_uid, v_pos, v_amount, nullif(trim(p_account_name),''), nullif(trim(p_bank_name),''),
     nullif(trim(p_account_number),''), nullif(trim(p_phone),''))
  returning id into v_id;

  select name into v_name from public.tournaments where id = p_tid;
  perform public.notify_admins(
    'gaming',
    'Prize claim submitted',
    coalesce(v_name,'A tournament') || ' — a winner submitted a payout claim of ' || public.fmt_naira(v_amount) || '.',
    '/admin/prizes'
  );
  return v_id;
end; $$;

-- ---- 6. Manager marks a claim paid ---------------------------------
create or replace function public.mark_prize_paid(
  p_claim_id uuid, p_reference text, p_proof_url text
) returns void language plpgsql security definer set search_path = public as $$
declare c record; v_name text;
begin
  select * into c from public.prize_claims where id = p_claim_id;
  if c is null then raise exception 'Claim not found'; end if;
  if not public.can_manage_tournament(c.tournament_id) then
    raise exception 'Not authorised to manage this tournament';
  end if;
  if c.status = 'paid' then raise exception 'This claim is already paid'; end if;

  update public.prize_claims set
    status = 'paid',
    reference = nullif(trim(p_reference),''),
    proof_url = coalesce(nullif(trim(p_proof_url),''), proof_url),
    paid_by = auth.uid(),
    paid_at = now()
  where id = p_claim_id;

  select name into v_name from public.tournaments where id = c.tournament_id;
  perform public.notify_user(
    c.player_id,
    'gaming',
    'Prize paid 🎉',
    'Your prize of ' || public.fmt_naira(c.amount) || ' for ' || coalesce(v_name,'the tournament') || ' has been paid.',
    '/dashboard'
  );
end; $$;

-- ---- 7. Manager rejects a claim ------------------------------------
create or replace function public.reject_prize_claim(
  p_claim_id uuid, p_note text
) returns void language plpgsql security definer set search_path = public as $$
declare c record; v_name text;
begin
  select * into c from public.prize_claims where id = p_claim_id;
  if c is null then raise exception 'Claim not found'; end if;
  if not public.can_manage_tournament(c.tournament_id) then
    raise exception 'Not authorised to manage this tournament';
  end if;

  update public.prize_claims set
    status = 'rejected',
    note = nullif(trim(p_note),''),
    paid_by = auth.uid()
  where id = p_claim_id;

  select name into v_name from public.tournaments where id = c.tournament_id;
  perform public.notify_user(
    c.player_id,
    'gaming',
    'Prize claim needs attention',
    'Your prize claim for ' || coalesce(v_name,'the tournament') || ' was not approved. ' || coalesce(nullif(trim(p_note),''), 'Please contact support.'),
    '/arena'
  );
end; $$;

-- =====================================================================
-- ROW LEVEL SECURITY — reads only; all writes go through the fns above.
-- =====================================================================
alter table public.prize_claims enable row level security;

drop policy if exists "prize_claims player read own" on public.prize_claims;
create policy "prize_claims player read own" on public.prize_claims
  for select using (auth.uid() = player_id);

drop policy if exists "prize_claims manager read" on public.prize_claims;
create policy "prize_claims manager read" on public.prize_claims
  for select using (public.can_manage_tournament(tournament_id));

-- =====================================================================
-- DONE — prize claim + payout layer installed.
-- =====================================================================

-- ===================== 0021_admin_management =====================
-- =====================================================================
-- G2X — Migration 0021: ADMIN MANAGEMENT (spec §22/§23)
-- Lets a SUPER ADMIN promote a user to admin, grant/remove super-admin,
-- or revoke admin — from the /admin/admins page. A plain profiles UPDATE
-- can't do this (RLS only allows updating your own row), so this runs as a
-- SECURITY DEFINER function that verifies the caller is a super admin.
--
-- Additive + idempotent. Depends on 0016 (is_super_admin, is_super_admin col).
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

create or replace function public.set_user_admin(
  p_target uuid, p_make_admin boolean, p_make_super boolean
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can manage admins';
  end if;
  if p_target = auth.uid() then
    raise exception 'You cannot change your own admin status';
  end if;
  update public.profiles set
    role = case when p_make_admin then 'admin' else 'user' end,
    is_super_admin = case when p_make_admin then coalesce(p_make_super, false) else false end
  where id = p_target;
  if not found then raise exception 'User not found'; end if;
end; $$;

-- =====================================================================
-- DONE — super admins can now manage the admin team from the app.
-- =====================================================================

-- ===================== 0023_admin_player_moderation =====================
-- =====================================================================
-- 0023 — ADMIN PLAYER MODERATION
-- Adds the server-side powers for the admin player page:
--   • delete a user account            (super admin)
--   • ban / reinstate in a tournament  (that tournament's manager)
--   • remove a registration entirely   (that tournament's manager)
-- Additive + idempotent (create or replace). Safe to re-run.
-- Suspension (block selling + joining) already exists via set_user_suspended.
-- =====================================================================

-- Hard-delete a user account (super admin only). Cascades the profile and all
-- gaming data (registrations/matches via ON DELETE CASCADE). If the user has
-- marketplace transactions (orders/reviews/payouts use RESTRICT foreign keys)
-- this RAISES — the app catches it and tells the admin to suspend instead.
create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can delete users';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot delete your own account';
  end if;
  delete from auth.users where id = p_user;
end;
$$;

-- Ban or reinstate a player in ONE tournament (manager of that tournament).
-- status: 'banned' (blocks re-join), 'confirmed' / 'pending' (reinstate).
create or replace function public.admin_set_registration_status(p_reg uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_tid text;
begin
  select tournament_id into v_tid from public.tournament_registrations where id = p_reg;
  if v_tid is null then raise exception 'Registration not found'; end if;
  if not public.can_manage_tournament(v_tid) then
    raise exception 'Not allowed to manage this tournament';
  end if;
  if p_status not in ('confirmed', 'pending', 'banned', 'removed') then
    raise exception 'Invalid status';
  end if;
  update public.tournament_registrations set status = p_status where id = p_reg;
end;
$$;

-- Remove a player's registration entirely (manager of that tournament).
create or replace function public.admin_remove_registration(p_reg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_tid text;
begin
  select tournament_id into v_tid from public.tournament_registrations where id = p_reg;
  if v_tid is null then return; end if;
  if not public.can_manage_tournament(v_tid) then
    raise exception 'Not allowed to manage this tournament';
  end if;
  delete from public.tournament_registrations where id = p_reg;
end;
$$;

grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_set_registration_status(uuid, text) to authenticated;
grant execute on function public.admin_remove_registration(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0024_announcements =====================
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

-- ===================== 0025_announcements_v2 =====================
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

-- ===================== 0026_content =====================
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

-- ===================== 0027_gaming_profile_fields =====================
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

-- ===================== 0028_settings_account =====================
-- =====================================================================
-- 0028 — SETTINGS / SELLING PROFILE / ACCOUNT
-- Selling profile is an EXTENSION of the one gaming profile: it only adds
-- selling-specific fields (seller_bio + an is_seller flag). Identity (name,
-- username, photo) stays the single profiles record. Bank stays private in
-- payout_details. Plus notification preferences + self-service delete.
-- Additive + idempotent.
-- =====================================================================

alter table public.profiles add column if not exists seller_bio text;
alter table public.profiles add column if not exists is_seller boolean not null default false;
alter table public.profiles add column if not exists notify_tournaments boolean not null default true;
alter table public.profiles add column if not exists notify_marketplace boolean not null default true;
alter table public.profiles add column if not exists notify_announcements boolean not null default true;

-- Self-service account deletion. Cascades gaming data; RAISES if the user
-- still has marketplace transactions (RESTRICT FKs) — the app surfaces that.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0029_onboarding =====================
-- =====================================================================
-- 0029 — MANDATORY GAMING-PROFILE ONBOARDING
-- Adds profiles.onboarded. New signups start false and are blocked from the
-- dashboard until they complete /create-gaming-profile. Existing users are
-- backfilled to true so they're never forced through onboarding.
-- Additive + idempotent.
-- =====================================================================

alter table public.profiles add column if not exists onboarded boolean not null default false;

-- Everyone who already exists is considered onboarded.
update public.profiles set onboarded = true where onboarded = false;

notify pgrst, 'reload schema';

-- ===================== 0030_social =====================
-- =====================================================================
-- 0030 — G2X SOCIAL LAYER
-- Follows, posts, likes, comments, private messaging. Real data only.
-- Reuses the existing notify_user() notification system + profiles identity.
-- Photo posts: 1 per user per rolling 24h, enforced server-side (SECURITY
-- DEFINER create_post), delete-proof (counts by created_at incl soft-deleted).
-- Messaging: text only, follow-gated, block-aware, participants-only RLS.
-- Additive + idempotent.
-- =====================================================================

-- ---------- FOLLOWS ----------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id);
alter table public.follows enable row level security;

drop policy if exists "follows read" on public.follows;
create policy "follows read" on public.follows for select using (true);
drop policy if exists "follows insert own" on public.follows;
create policy "follows insert own" on public.follows for insert with check (follower_id = auth.uid());
drop policy if exists "follows delete own" on public.follows;
create policy "follows delete own" on public.follows for delete using (follower_id = auth.uid());

-- notify the followed player
create or replace function public.tg_notify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.follower_id;
  perform public.notify_user(new.following_id, 'follow', v_name || ' started following you.', null, '/players/' || new.follower_id::text);
  return new;
end; $$;
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows for each row execute function public.tg_notify_follow();

-- ---------- POSTS ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint posts_len check (content is null or char_length(content) <= 2000),
  constraint posts_nonempty check (content is not null or image_path is not null)
);
create index if not exists posts_created_idx on public.posts(created_at desc);
create index if not exists posts_author_idx on public.posts(author_id, created_at desc);
alter table public.posts enable row level security;

drop policy if exists "posts read" on public.posts;
create policy "posts read" on public.posts for select using (deleted_at is null or author_id = auth.uid() or public.is_admin());
-- No direct INSERT policy: posts are created only via create_post() so the
-- photo/char limits can't be bypassed. Authors may edit/soft-delete their own.
drop policy if exists "posts update own" on public.posts;
create policy "posts update own" on public.posts for update using (author_id = auth.uid() or public.is_admin());

-- Create a post with server-side limits (2000 chars + 1 photo / 24h).
create or replace function public.create_post(p_content text, p_image_path text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_content text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  v_content := nullif(btrim(coalesce(p_content, '')), '');
  if v_content is null and p_image_path is null then raise exception 'Write something or add a photo'; end if;
  if v_content is not null and char_length(v_content) > 2000 then raise exception 'Post is too long (max 2000 characters)'; end if;

  if p_image_path is not null then
    -- Delete-proof: count ALL photo posts (incl. soft-deleted) in the last 24h.
    if exists (
      select 1 from public.posts
      where author_id = v_uid and image_path is not null and created_at > now() - interval '24 hours'
    ) then
      raise exception 'Photo limit reached. You can upload another photo after 24 hours.';
    end if;
  end if;

  insert into public.posts (author_id, content, image_path)
  values (v_uid, v_content, p_image_path)
  returning id into v_id;
  return v_id;
end; $$;
grant execute on function public.create_post(text, text) to authenticated;

-- notify followers when a post is published
create or replace function public.tg_notify_new_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.author_id;
  insert into public.notifications (user_id, type, title, body, link)
  select f.follower_id, 'post', v_name || ' shared a new post.', null, '/community?post=' || new.id::text
  from public.follows f where f.following_id = new.author_id;
  return new;
end; $$;
drop trigger if exists posts_notify_followers on public.posts;
create trigger posts_notify_followers after insert on public.posts for each row execute function public.tg_notify_new_post();

-- ---------- POST LIKES ----------
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_likes enable row level security;
drop policy if exists "likes read" on public.post_likes;
create policy "likes read" on public.post_likes for select using (true);
drop policy if exists "likes insert own" on public.post_likes;
create policy "likes insert own" on public.post_likes for insert with check (user_id = auth.uid());
drop policy if exists "likes delete own" on public.post_likes;
create policy "likes delete own" on public.post_likes for delete using (user_id = auth.uid());

create or replace function public.tg_notify_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_name text;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' liked your post.', null, '/community?post=' || new.post_id::text);
  return new;
end; $$;
drop trigger if exists likes_notify on public.post_likes;
create trigger likes_notify after insert on public.post_likes for each row execute function public.tg_notify_like();

-- ---------- POST COMMENTS ----------
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comment_len check (char_length(content) between 1 and 1000)
);
create index if not exists comments_post_idx on public.post_comments(post_id, created_at);
alter table public.post_comments enable row level security;
drop policy if exists "comments read" on public.post_comments;
create policy "comments read" on public.post_comments for select using (true);
drop policy if exists "comments insert own" on public.post_comments;
create policy "comments insert own" on public.post_comments for insert with check (user_id = auth.uid());
drop policy if exists "comments delete own or admin" on public.post_comments;
create policy "comments delete own or admin" on public.post_comments for delete using (user_id = auth.uid() or public.is_admin());

create or replace function public.tg_notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_name text;
begin
  select author_id into v_author from public.posts where id = new.post_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' commented on your post.', null, '/community?post=' || new.post_id::text);
  return new;
end; $$;
drop trigger if exists comments_notify on public.post_comments;
create trigger comments_notify after insert on public.post_comments for each row execute function public.tg_notify_comment();

-- ---------- BLOCKS ----------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_no_self check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
drop policy if exists "blocks own" on public.blocks;
create policy "blocks own" on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ---------- MESSAGING ----------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (conversation_id, user_id)
);
create index if not exists conv_part_user_idx on public.conversation_participants(user_id);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint message_len check (char_length(content) between 1 and 2000)
);
create index if not exists messages_conv_idx on public.messages(conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

-- Am I a participant of this conversation?
create or replace function public.is_conversation_participant(p_conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_participants where conversation_id = p_conv and user_id = auth.uid());
$$;

drop policy if exists "conv read" on public.conversations;
create policy "conv read" on public.conversations for select using (public.is_conversation_participant(id));
drop policy if exists "conv_part read" on public.conversation_participants;
create policy "conv_part read" on public.conversation_participants for select using (public.is_conversation_participant(conversation_id));
drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages for select using (public.is_conversation_participant(conversation_id));
-- mark-as-read: a participant may update messages in their conversation
drop policy if exists "messages update read" on public.messages;
create policy "messages update read" on public.messages for update using (public.is_conversation_participant(conversation_id));
-- No direct insert: messages are sent only via send_message() (follow-gated + block-aware).

-- Send a text message. Rule: you may message a player you FOLLOW, and only if
-- they haven't blocked you. Reuses/creates one persistent conversation per pair.
create or replace function public.send_message(p_recipient uuid, p_content text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_conv uuid; v_body text; v_name text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if p_recipient is null or p_recipient = v_uid then raise exception 'Invalid recipient'; end if;
  v_body := nullif(btrim(coalesce(p_content, '')), '');
  if v_body is null then raise exception 'Message is empty'; end if;
  if char_length(v_body) > 2000 then raise exception 'Message is too long (max 2000 characters)'; end if;

  if not exists (select 1 from public.follows where follower_id = v_uid and following_id = p_recipient) then
    raise exception 'You can only message players you follow';
  end if;
  if exists (select 1 from public.blocks where blocker_id = p_recipient and blocked_id = v_uid) then
    raise exception 'You can''t message this player';
  end if;

  -- find the existing 1:1 conversation between the two, else create it
  select cp.conversation_id into v_conv
  from public.conversation_participants cp
  join public.conversation_participants cp2 on cp2.conversation_id = cp.conversation_id
  where cp.user_id = v_uid and cp2.user_id = p_recipient
  limit 1;

  if v_conv is null then
    insert into public.conversations default values returning id into v_conv;
    insert into public.conversation_participants (conversation_id, user_id) values (v_conv, v_uid), (v_conv, p_recipient);
  end if;

  insert into public.messages (conversation_id, sender_id, content) values (v_conv, v_uid, v_body);
  update public.conversations set updated_at = now() where id = v_conv;

  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = v_uid;
  perform public.notify_user(p_recipient, 'message', v_name || ' sent you a message.', null, '/messages/' || v_conv::text);
  return v_conv;
end; $$;
grant execute on function public.send_message(uuid, text) to authenticated;

-- Mark all messages in a conversation as read for the current user (messages
-- from the other participant). Participant-guarded.
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_conversation_participant(p_conv) then return; end if;
  update public.messages set read_at = now()
  where conversation_id = p_conv and sender_id <> auth.uid() and read_at is null;
end; $$;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------- STORAGE: g2x-post-images ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('g2x-post-images', 'g2x-post-images', true, 5242880,
  array['image/png','image/jpeg','image/jpg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "post-images public read" on storage.objects;
create policy "post-images public read" on storage.objects for select using (bucket_id = 'g2x-post-images');
drop policy if exists "post-images auth insert" on storage.objects;
create policy "post-images auth insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'g2x-post-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "post-images auth delete" on storage.objects;
create policy "post-images auth delete" on storage.objects for delete to authenticated
  using (bucket_id = 'g2x-post-images' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';

-- ===================== 0031_chat_upgrade =====================
-- =====================================================================
-- 0031 — CHAT UPGRADE
-- Reply-to-message, edit + soft-delete (sender only). send_message gains an
-- optional reply target. Online status uses the existing profiles.last_seen_at
-- (touch_last_seen from 0015). Typing indicator is realtime-broadcast only
-- (no DB). Additive + idempotent.
-- =====================================================================

alter table public.messages add column if not exists reply_to uuid references public.messages(id) on delete set null;
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;

-- send_message now accepts an optional reply target.
drop function if exists public.send_message(uuid, text);
create or replace function public.send_message(p_recipient uuid, p_content text, p_reply_to uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_conv uuid; v_body text; v_name text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if p_recipient is null or p_recipient = v_uid then raise exception 'Invalid recipient'; end if;
  v_body := nullif(btrim(coalesce(p_content, '')), '');
  if v_body is null then raise exception 'Message is empty'; end if;
  if char_length(v_body) > 2000 then raise exception 'Message is too long (max 2000 characters)'; end if;

  if not exists (select 1 from public.follows where follower_id = v_uid and following_id = p_recipient) then
    raise exception 'You can only message players you follow';
  end if;
  if exists (select 1 from public.blocks where blocker_id = p_recipient and blocked_id = v_uid) then
    raise exception 'You can''t message this player';
  end if;

  select cp.conversation_id into v_conv
  from public.conversation_participants cp
  join public.conversation_participants cp2 on cp2.conversation_id = cp.conversation_id
  where cp.user_id = v_uid and cp2.user_id = p_recipient
  limit 1;

  if v_conv is null then
    insert into public.conversations default values returning id into v_conv;
    insert into public.conversation_participants (conversation_id, user_id) values (v_conv, v_uid), (v_conv, p_recipient);
  end if;

  insert into public.messages (conversation_id, sender_id, content, reply_to) values (v_conv, v_uid, v_body, p_reply_to);
  update public.conversations set updated_at = now() where id = v_conv;

  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = v_uid;
  perform public.notify_user(p_recipient, 'message', v_name || ' sent you a message.', null, '/messages/' || v_uid::text);
  return v_conv;
end; $$;
grant execute on function public.send_message(uuid, text, uuid) to authenticated;

-- Edit your own message.
create or replace function public.edit_message(p_msg uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_body text;
begin
  v_body := nullif(btrim(coalesce(p_content, '')), '');
  if v_body is null then raise exception 'Message is empty'; end if;
  if char_length(v_body) > 2000 then raise exception 'Too long'; end if;
  update public.messages set content = v_body, edited_at = now()
  where id = p_msg and sender_id = auth.uid() and deleted_at is null;
end; $$;
grant execute on function public.edit_message(uuid, text) to authenticated;

-- Soft-delete your own message.
create or replace function public.delete_message(p_msg uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.messages set deleted_at = now(), content = ''
  where id = p_msg and sender_id = auth.uid();
end; $$;
grant execute on function public.delete_message(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ===================== 0032_comment_replies_likes =====================
-- =====================================================================
-- 0032 — COMMENT REPLIES + COMMENT LIKES
-- Threaded replies (one level) on comments + likes on comments, with
-- notifications. Additive + idempotent. Requires 0030.
-- =====================================================================

alter table public.post_comments add column if not exists parent_id uuid references public.post_comments(id) on delete cascade;
create index if not exists comments_parent_idx on public.post_comments(parent_id);

-- ---- comment likes ----
create table if not exists public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.comment_likes enable row level security;
drop policy if exists "comment_likes read" on public.comment_likes;
create policy "comment_likes read" on public.comment_likes for select using (true);
drop policy if exists "comment_likes insert own" on public.comment_likes;
create policy "comment_likes insert own" on public.comment_likes for insert with check (user_id = auth.uid());
drop policy if exists "comment_likes delete own" on public.comment_likes;
create policy "comment_likes delete own" on public.comment_likes for delete using (user_id = auth.uid());

create or replace function public.tg_notify_comment_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_post uuid; v_name text;
begin
  select user_id, post_id into v_author, v_post from public.post_comments where id = new.comment_id;
  if v_author is null or v_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  perform public.notify_user(v_author, 'post', v_name || ' liked your comment.', null, '/community?post=' || v_post::text);
  return new;
end; $$;
drop trigger if exists comment_likes_notify on public.comment_likes;
create trigger comment_likes_notify after insert on public.comment_likes for each row execute function public.tg_notify_comment_like();

-- ---- reply notifications: notify the post author AND (on a reply) the parent
-- comment's author. Redefines the 0030 comment trigger.
create or replace function public.tg_notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_post_author uuid; v_parent_author uuid; v_name text;
begin
  select coalesce(display_name, username, 'A player') into v_name from public.profiles where id = new.user_id;
  select author_id into v_post_author from public.posts where id = new.post_id;
  if v_post_author is not null and v_post_author <> new.user_id then
    perform public.notify_user(v_post_author, 'post', v_name || ' commented on your post.', null, '/community?post=' || new.post_id::text);
  end if;
  if new.parent_id is not null then
    select user_id into v_parent_author from public.post_comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> new.user_id and v_parent_author is distinct from v_post_author then
      perform public.notify_user(v_parent_author, 'post', v_name || ' replied to your comment.', null, '/community?post=' || new.post_id::text);
    end if;
  end if;
  return new;
end; $$;

notify pgrst, 'reload schema';

