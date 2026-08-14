-- =====================================================================
-- GM Marketplace — Migration 0004: orders, manual payments, settings
-- Secure state machine via SECURITY DEFINER functions (no client-side
-- status tampering). Run in Supabase SQL Editor.
-- =====================================================================

-- ---------- ORDER STATUS ENUM (full state machine, spec §15) ----------
do $$ begin
  create type order_status as enum (
    'ORDER_CREATED','AWAITING_PAYMENT','PAYMENT_PROOF_SUBMITTED',
    'PAYMENT_UNDER_REVIEW','PAYMENT_CONFIRMED','AWAITING_SELLER_DELIVERY',
    'ACCOUNT_DELIVERED','BUYER_REVIEWING','COMPLETED',
    'PAYMENT_FAILED','PAYMENT_REJECTED','DISPUTED','CANCELLED','REFUNDED'
  );
exception when duplicate_object then null; end $$;

-- ---------- PLATFORM SETTINGS (single row, spec §23/§46) ----------
create table if not exists public.platform_settings (
  id int primary key default 1,
  platform_name text not null default 'GameMarket',
  bank_name text,
  account_name text,
  account_number text,
  payment_instructions text,
  commission_percentage numeric(5,2) not null default 5.0,
  commission_flat integer not null default 0,
  review_window_hours int not null default 48,
  updated_at timestamptz not null default now(),
  constraint platform_settings_singleton check (id = 1)
);
insert into public.platform_settings (id, payment_instructions)
values (1, 'Transfer the exact total to the account below, using your Order Reference as the transfer description/narration. Then submit your payment proof.')
on conflict (id) do nothing;

-- ---------- ORDERS ----------
create sequence if not exists public.order_ref_seq start 10001;

create table if not exists public.orders (
  id text primary key default ('ORD-' || nextval('public.order_ref_seq')::text),
  buyer_id uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  listing_id text not null references public.listings(id),
  price integer not null,
  platform_fee integer not null,
  total integer not null,
  status order_status not null default 'AWAITING_PAYMENT',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_buyer_idx on public.orders(buyer_id);
create index if not exists orders_seller_idx on public.orders(seller_id);
create index if not exists orders_status_idx on public.orders(status);

-- ---------- ORDER EVENTS (transition log / audit) ----------
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text,
  note text,
  actor uuid,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events(order_id);

-- ---------- PAYMENT PROOFS ----------
create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  reference text,
  amount integer,
  note text,
  screenshot_url text,
  submitted_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists payment_proofs_order_idx on public.payment_proofs(order_id);

-- =====================================================================
-- SECURE TRANSITION FUNCTIONS (SECURITY DEFINER)
-- =====================================================================

-- Buyer places an order (fees computed from settings; can't buy own listing)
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
  select * into v_listing from listings where id = p_listing_id;
  if not found then raise exception 'Listing not found'; end if;
  if v_listing.status not in ('APPROVED','ACTIVE') then raise exception 'Listing is not available'; end if;
  if v_listing.seller_id = v_buyer then raise exception 'You cannot buy your own listing'; end if;

  select * into v_set from platform_settings where id = 1;
  v_fee := round(v_listing.price * coalesce(v_set.commission_percentage,0) / 100.0 + coalesce(v_set.commission_flat,0));

  insert into orders (buyer_id, seller_id, listing_id, price, platform_fee, total, status)
  values (v_buyer, v_listing.seller_id, v_listing.id, v_listing.price, v_fee, v_listing.price + v_fee, 'AWAITING_PAYMENT')
  returning id into v_id;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (v_id, null, 'AWAITING_PAYMENT', 'Order created', v_buyer);
  return v_id;
end; $$;

-- Buyer submits payment proof → PAYMENT_UNDER_REVIEW
create or replace function public.submit_payment_proof(
  p_order_id text, p_reference text, p_amount integer, p_note text, p_screenshot_url text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status not in ('AWAITING_PAYMENT','PAYMENT_REJECTED') then
    raise exception 'Payment cannot be submitted at this stage'; end if;

  insert into payment_proofs (order_id, reference, amount, note, screenshot_url, submitted_by)
  values (p_order_id, p_reference, p_amount, p_note, p_screenshot_url, auth.uid());

  update orders set status = 'PAYMENT_UNDER_REVIEW', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'PAYMENT_UNDER_REVIEW', 'Buyer submitted payment proof', auth.uid());
end; $$;

-- Admin confirms payment → PAYMENT_CONFIRMED
create or replace function public.confirm_payment(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'PAYMENT_UNDER_REVIEW' then raise exception 'Order is not awaiting verification'; end if;

  update orders set status = 'PAYMENT_CONFIRMED', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'PAYMENT_CONFIRMED', 'Admin verified payment received', auth.uid());
end; $$;

-- Admin rejects payment → PAYMENT_REJECTED (buyer can resubmit)
create or replace function public.reject_payment(p_order_id text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'PAYMENT_UNDER_REVIEW' then raise exception 'Order is not awaiting verification'; end if;

  update orders set status = 'PAYMENT_REJECTED', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'PAYMENT_REJECTED', coalesce('Rejected: ' || p_reason, 'Payment rejected'), auth.uid());
end; $$;

-- Buyer cancels an unpaid order
create or replace function public.cancel_order(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status not in ('AWAITING_PAYMENT','PAYMENT_REJECTED') then
    raise exception 'This order can no longer be cancelled'; end if;
  update orders set status = 'CANCELLED', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'CANCELLED', 'Buyer cancelled the order', auth.uid());
end; $$;

-- =====================================================================
-- ROW LEVEL SECURITY  (read-only for users; writes go through functions)
-- =====================================================================
alter table public.platform_settings enable row level security;
alter table public.orders            enable row level security;
alter table public.order_events      enable row level security;
alter table public.payment_proofs    enable row level security;

-- settings: any logged-in user can read (for payment instructions); admin edits
drop policy if exists "settings read" on public.platform_settings;
create policy "settings read" on public.platform_settings
  for select using (auth.uid() is not null);
drop policy if exists "settings admin update" on public.platform_settings;
create policy "settings admin update" on public.platform_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- orders: buyer, seller, admin can read; no direct writes (functions only)
drop policy if exists "orders read" on public.orders;
create policy "orders read" on public.orders
  for select using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());

drop policy if exists "order_events read" on public.order_events;
create policy "order_events read" on public.order_events
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "payment_proofs read" on public.payment_proofs;
create policy "payment_proofs read" on public.payment_proofs
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));

-- =====================================================================
-- PRIVATE STORAGE for payment proof screenshots
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs','payment-proofs', false, 10485760,
        array['image/jpeg','image/jpg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = excluded.public;

drop policy if exists "pp_user_insert" on storage.objects;
create policy "pp_user_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "pp_read" on storage.objects;
create policy "pp_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
