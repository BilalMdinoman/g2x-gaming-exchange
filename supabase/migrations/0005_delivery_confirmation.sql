-- =====================================================================
-- GM Marketplace — Migration 0005: seller delivery + buyer confirmation
-- (spec §19-20). Secure delivery content, function-only transitions.
-- Run in Supabase SQL Editor.
-- =====================================================================

-- ---------- DELIVERIES (sensitive handover details) ----------
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders(id) on delete cascade,
  content text,                     -- credentials / handover instructions (private)
  delivered_by uuid,
  delivered_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.deliveries enable row level security;
drop policy if exists "deliveries read" on public.deliveries;
create policy "deliveries read" on public.deliveries
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));
-- writes go through SECURITY DEFINER functions only (no direct insert/update policy)

-- ---------- confirm_payment now moves to AWAITING_SELLER_DELIVERY ----------
create or replace function public.confirm_payment(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'PAYMENT_UNDER_REVIEW' then raise exception 'Order is not awaiting verification'; end if;

  update orders set status = 'AWAITING_SELLER_DELIVERY', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'AWAITING_SELLER_DELIVERY', 'Admin verified payment; awaiting seller delivery', auth.uid());
end; $$;

-- Move any already-confirmed test orders forward so the seller can deliver
update public.orders set status = 'AWAITING_SELLER_DELIVERY'
where status = 'PAYMENT_CONFIRMED';

-- ---------- Seller delivers the account ----------
create or replace function public.deliver_account(p_order_id text, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.seller_id <> auth.uid() then raise exception 'Only the seller can deliver'; end if;
  if v_order.status not in ('AWAITING_SELLER_DELIVERY','PAYMENT_CONFIRMED') then
    raise exception 'Order is not ready for delivery'; end if;
  if coalesce(trim(p_content),'') = '' then raise exception 'Delivery details are required'; end if;

  insert into deliveries (order_id, content, delivered_by, delivered_at)
  values (p_order_id, p_content, auth.uid(), now())
  on conflict (order_id) do update
    set content = excluded.content, delivered_by = excluded.delivered_by, delivered_at = now();

  update orders set status = 'ACCOUNT_DELIVERED', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'ACCOUNT_DELIVERED', 'Seller delivered the account', auth.uid());
end; $$;

-- ---------- Buyer confirms receipt → COMPLETED ----------
create or replace function public.confirm_receipt(p_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status <> 'ACCOUNT_DELIVERED' then raise exception 'Order is not awaiting your confirmation'; end if;

  update orders set status = 'COMPLETED', updated_at = now() where id = p_order_id;
  update deliveries set received_at = now() where order_id = p_order_id;
  update profiles set completed_transactions = completed_transactions + 1 where id = v_order.seller_id;
  -- mark the listing sold
  update listings set status = 'SOLD' where id = v_order.listing_id;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'COMPLETED', 'Buyer confirmed receipt', auth.uid());
end; $$;

-- ---------- Buyer reports a problem → DISPUTED ----------
create or replace function public.report_problem(p_order_id text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status not in ('ACCOUNT_DELIVERED','BUYER_REVIEWING') then
    raise exception 'You can only report a problem after delivery'; end if;

  update orders set status = 'DISPUTED', updated_at = now() where id = p_order_id;
  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'DISPUTED',
          coalesce('Problem reported: ' || p_reason, 'Problem reported'), auth.uid());
end; $$;
