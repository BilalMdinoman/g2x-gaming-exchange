-- =====================================================================
-- GM / G2X — Migration 0015: assisted account handover upgrade
-- Incremental upgrade to the EXISTING system. Adds:
--   1. Seller presence (last_seen_at) for "Active now" + Online Sellers filter
--   2. Secure per-listing account credentials (mandatory, never public)
--   3. Guided verification requests inside the existing order panel
--   4. Configurable buyer-protection window
--   5. Server-side duplicate-purchase guard
-- Reuses the existing notifications (0011) + order_events + presence.
-- Nothing existing is renamed or removed. Run AFTER 0014.
-- =====================================================================

-- =====================================================================
-- 1. SELLER PRESENCE  (§5 "Active now" + Online Sellers filter)
-- profiles is readable-all (0001), so last_seen_at can drive the badge.
-- =====================================================================
alter table public.profiles
  add column if not exists last_seen_at timestamptz;

-- Lightweight heartbeat the browser calls periodically. SECURITY DEFINER so
-- it only ever touches last_seen_at (no broad self-update needed).
create or replace function public.touch_last_seen()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  update profiles set last_seen_at = now() where id = auth.uid();
end; $$;

-- =====================================================================
-- 2. SECURE LISTING CREDENTIALS  (§2, §3 mandatory account info)
-- One row per listing. Sensitive: seller + admin only. NEVER selected by
-- the public marketplace queries. Buyers never read this table directly;
-- the seller uses it to guide the handover through the order panel.
-- =====================================================================
create table if not exists public.listing_credentials (
  listing_id text primary key references public.listings(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  game_slug text not null,
  data jsonb not null default '{}'::jsonb,   -- game-specific fields (login email, etc.)
  confirmed boolean not null default false,  -- seller confirmed info is accurate/functional
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.listing_credentials enable row level security;

-- Seller reads/writes own; admin reads. No public/buyer read.
drop policy if exists "listing_credentials owner read" on public.listing_credentials;
create policy "listing_credentials owner read" on public.listing_credentials
  for select using (seller_id = auth.uid() or public.is_admin());

drop policy if exists "listing_credentials owner insert" on public.listing_credentials;
create policy "listing_credentials owner insert" on public.listing_credentials
  for insert with check (seller_id = auth.uid());

drop policy if exists "listing_credentials owner update" on public.listing_credentials;
create policy "listing_credentials owner update" on public.listing_credentials
  for update using (seller_id = auth.uid()) with check (seller_id = auth.uid());

-- =====================================================================
-- 3. GUIDED VERIFICATION REQUESTS  (§7-§11 assisted handover)
-- Buyer asks for a login code / account-change code; seller responds; all
-- attached to the order and visible only to buyer, seller and admin.
-- =====================================================================
do $$ begin
  create type verification_kind as enum ('LOGIN_CODE', 'ACCOUNT_CHANGE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type verification_state as enum ('REQUESTED', 'SELLER_RESPONDED', 'COMPLETED');
exception when duplicate_object then null; end $$;

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  kind verification_kind not null,
  state verification_state not null default 'REQUESTED',
  buyer_note text,                 -- optional context from the buyer
  seller_response text,            -- the verification code / info (sensitive)
  requested_by uuid not null,
  responded_by uuid,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  completed_at timestamptz
);
create index if not exists verification_requests_order_idx
  on public.verification_requests(order_id, created_at);

alter table public.verification_requests enable row level security;

-- Only the order's buyer, seller or an admin can read these.
drop policy if exists "verification read" on public.verification_requests;
create policy "verification read" on public.verification_requests
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));
-- All writes go through the SECURITY DEFINER functions below (no write policy).

-- Buyer opens a verification request → notify seller, log timeline event.
create or replace function public.request_verification(
  p_order_id text, p_kind verification_kind, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_order record; v_id uuid; v_label text; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status not in ('AWAITING_SELLER_DELIVERY','ACCOUNT_DELIVERED') then
    raise exception 'Handover is not active for this order'; end if;

  -- Don't allow a second OPEN request of the same kind.
  if exists (select 1 from verification_requests
             where order_id = p_order_id and kind = p_kind and state <> 'COMPLETED') then
    raise exception 'A request of this type is already open';
  end if;

  -- Account-change verification only makes sense after a login code was handled.
  if p_kind = 'ACCOUNT_CHANGE' and not exists (
      select 1 from verification_requests
      where order_id = p_order_id and kind = 'LOGIN_CODE'
        and state in ('SELLER_RESPONDED','COMPLETED')) then
    raise exception 'Request the login verification code first';
  end if;

  insert into verification_requests (order_id, kind, buyer_note, requested_by)
  values (p_order_id, p_kind, nullif(trim(p_note), ''), auth.uid())
  returning id into v_id;

  v_label := case p_kind when 'LOGIN_CODE' then 'Login verification'
                         else 'Account-change verification' end;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, v_order.status::text,
          v_label || ' requested', auth.uid());

  perform notify_user(v_order.seller_id, 'delivery', 'Action required: ' || v_label,
    'The buyer requested ' || lower(v_label) || ' for ' || p_order_id
      || '. Please provide it in the order.', '/dashboard/orders/' || p_order_id);
  return v_id;
end; $$;

-- Seller answers a verification request → notify buyer, log event.
create or replace function public.respond_verification(
  p_request_id uuid, p_response text)
returns void language plpgsql security definer set search_path = public as $$
declare v_req record; v_order record; v_label text; begin
  if coalesce(trim(p_response), '') = '' then raise exception 'A response is required'; end if;
  select * into v_req from verification_requests where id = p_request_id;
  if not found then raise exception 'Request not found'; end if;
  select * into v_order from orders where id = v_req.order_id;
  if v_order.seller_id <> auth.uid() then raise exception 'Only the seller can respond'; end if;
  if v_req.state = 'COMPLETED' then raise exception 'This request is already completed'; end if;

  update verification_requests
    set seller_response = p_response, state = 'SELLER_RESPONDED',
        responded_by = auth.uid(), responded_at = now()
  where id = p_request_id;

  v_label := case v_req.kind when 'LOGIN_CODE' then 'Login verification'
                             else 'Account-change verification' end;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (v_order.id, v_order.status::text, v_order.status::text,
          'Seller responded to ' || lower(v_label), auth.uid());

  perform notify_user(v_order.buyer_id, 'delivery', 'Seller responded',
    'The seller answered your ' || lower(v_label) || ' request for ' || v_order.id || '.',
    '/dashboard/orders/' || v_order.id);
end; $$;

-- Buyer marks a verification step done (used it successfully).
create or replace function public.complete_verification(p_request_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_req record; v_order record; begin
  select * into v_req from verification_requests where id = p_request_id;
  if not found then raise exception 'Request not found'; end if;
  select * into v_order from orders where id = v_req.order_id;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  update verification_requests set state = 'COMPLETED', completed_at = now()
  where id = p_request_id;
end; $$;

-- =====================================================================
-- 4. BUYER PROTECTION WINDOW  (§13 configurable, no new order states)
-- =====================================================================
alter table public.platform_settings
  add column if not exists buyer_protection_hours int not null default 24;

-- =====================================================================
-- 5. SERVER-SIDE DUPLICATE-PURCHASE GUARD  (§17)
-- Redefines create_order (keeps ALL 0014 logic incl. suspension checks) and
-- adds: block a new order when the listing already has an in-progress order.
-- Combined with the existing SOLD trigger, an account cannot be sold twice.
-- =====================================================================
create or replace function public.create_order(p_listing_id text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_buyer uuid := auth.uid();
  v_listing record;
  v_set record;
  v_fee integer;
  v_id text;
begin
  if v_buyer is null then raise exception 'Not authenticated'; end if;
  if exists (select 1 from profiles where id = v_buyer and is_suspended) then
    raise exception 'Your account is suspended and cannot place orders'; end if;

  select * into v_listing from listings where id = p_listing_id;
  if not found then raise exception 'Listing not found'; end if;
  if v_listing.status not in ('APPROVED','ACTIVE') then raise exception 'Listing is not available'; end if;
  if v_listing.seller_id = v_buyer then raise exception 'You cannot buy your own listing'; end if;
  if exists (select 1 from profiles where id = v_listing.seller_id and is_suspended) then
    raise exception 'This seller is suspended'; end if;

  -- Duplicate-purchase guard: only one live order per listing at a time.
  if exists (select 1 from orders where listing_id = p_listing_id
             and status not in ('CANCELLED','PAYMENT_REJECTED','PAYMENT_FAILED','REFUNDED')) then
    raise exception 'This account already has an order in progress';
  end if;

  select * into v_set from platform_settings where id = 1;
  v_fee := round(v_listing.price * coalesce(v_set.commission_percentage,0) / 100.0 + coalesce(v_set.commission_flat,0));

  insert into orders (buyer_id, seller_id, listing_id, price, platform_fee, total, status)
  values (v_buyer, v_listing.seller_id, v_listing.id, v_listing.price, v_fee, v_listing.price + v_fee, 'AWAITING_PAYMENT')
  returning id into v_id;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (v_id, null, 'AWAITING_PAYMENT', 'Order created', v_buyer);
  return v_id;
end; $$;

-- Refresh PostgREST schema cache so the new functions/columns are callable.
notify pgrst, 'reload schema';
