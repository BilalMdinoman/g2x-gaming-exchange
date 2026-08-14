-- =====================================================================
-- GM Marketplace — Migration 0006: dispute resolution (spec §21)
-- A buyer who reports a problem opens a dispute. Buyer, seller and admin
-- can discuss it in a thread. An admin resolves it by either REFUNDING the
-- buyer or RELEASING the sale to the seller. All transitions run through
-- SECURITY DEFINER functions (no client-side tampering).
-- Run in Supabase SQL Editor AFTER 0005.
-- =====================================================================

-- ---------- DISPUTE STATUS ENUM ----------
do $$ begin
  create type dispute_status as enum ('OPEN','RESOLVED_REFUND','RESOLVED_RELEASE');
exception when duplicate_object then null; end $$;

-- ---------- DISPUTES (one per order) ----------
create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders(id) on delete cascade,
  reason text,                          -- buyer's opening reason
  status dispute_status not null default 'OPEN',
  opened_by uuid,
  resolution_note text,                 -- admin's note when resolving
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists disputes_status_idx on public.disputes(status);

alter table public.disputes enable row level security;
drop policy if exists "disputes read" on public.disputes;
create policy "disputes read" on public.disputes
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));
-- writes go through SECURITY DEFINER functions only

-- ---------- DISPUTE MESSAGES (thread: buyer / seller / admin) ----------
create table if not exists public.dispute_messages (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null references public.disputes(id) on delete cascade,
  author_id uuid references public.profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists dispute_messages_dispute_idx on public.dispute_messages(dispute_id);

alter table public.dispute_messages enable row level security;
drop policy if exists "dispute messages read" on public.dispute_messages;
create policy "dispute messages read" on public.dispute_messages
  for select using (exists (
    select 1 from public.disputes d
    join public.orders o on o.id = d.order_id
    where d.id = dispute_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid() or public.is_admin())
  ));

-- ---------- report_problem now OPENS a dispute (redefines 0005 version) ----------
create or replace function public.report_problem(p_order_id text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; v_dispute_id uuid; begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Not your order'; end if;
  if v_order.status not in ('ACCOUNT_DELIVERED','BUYER_REVIEWING') then
    raise exception 'You can only report a problem after delivery'; end if;

  update orders set status = 'DISPUTED', updated_at = now() where id = p_order_id;

  insert into disputes (order_id, reason, opened_by)
  values (p_order_id, nullif(trim(p_reason), ''), auth.uid())
  on conflict (order_id) do update
    set status = 'OPEN', reason = excluded.reason, opened_by = excluded.opened_by,
        resolution_note = null, resolved_by = null, resolved_at = null
  returning id into v_dispute_id;

  if coalesce(trim(p_reason), '') <> '' then
    insert into dispute_messages (dispute_id, author_id, body)
    values (v_dispute_id, auth.uid(), trim(p_reason));
  end if;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_order.status::text, 'DISPUTED',
          coalesce('Problem reported: ' || nullif(trim(p_reason), ''), 'Problem reported'), auth.uid());
end; $$;

-- ---------- Add a message to an open dispute (buyer / seller / admin) ----------
create or replace function public.add_dispute_message(p_order_id text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; v_dispute record; begin
  if coalesce(trim(p_body), '') = '' then raise exception 'Message cannot be empty'; end if;
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if not (v_order.buyer_id = auth.uid() or v_order.seller_id = auth.uid() or public.is_admin()) then
    raise exception 'Not allowed to post here'; end if;

  select * into v_dispute from disputes where order_id = p_order_id;
  if not found then raise exception 'No dispute on this order'; end if;
  if v_dispute.status <> 'OPEN' then raise exception 'This dispute is already resolved'; end if;

  insert into dispute_messages (dispute_id, author_id, body)
  values (v_dispute.id, auth.uid(), trim(p_body));
end; $$;

-- ---------- Admin resolves the dispute (REFUND buyer or RELEASE to seller) ----------
create or replace function public.resolve_dispute(p_order_id text, p_outcome text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; v_dispute record; v_new_order order_status; v_new_dispute dispute_status; begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_outcome not in ('REFUND','RELEASE') then raise exception 'Invalid resolution'; end if;

  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'DISPUTED' then raise exception 'Order is not in dispute'; end if;

  select * into v_dispute from disputes where order_id = p_order_id;
  if not found then raise exception 'No dispute on this order'; end if;
  if v_dispute.status <> 'OPEN' then raise exception 'This dispute is already resolved'; end if;

  if p_outcome = 'REFUND' then
    v_new_order := 'REFUNDED'; v_new_dispute := 'RESOLVED_REFUND';
  else
    v_new_order := 'COMPLETED'; v_new_dispute := 'RESOLVED_RELEASE';
    -- side with seller: credit the sale exactly like a normal completion
    update profiles set completed_transactions = completed_transactions + 1
      where id = v_order.seller_id;
    update listings set status = 'SOLD' where id = v_order.listing_id;
  end if;

  update orders set status = v_new_order, updated_at = now() where id = p_order_id;

  update disputes set status = v_new_dispute, resolution_note = nullif(trim(p_note), ''),
    resolved_by = auth.uid(), resolved_at = now()
  where id = v_dispute.id;

  if coalesce(trim(p_note), '') <> '' then
    insert into dispute_messages (dispute_id, author_id, body)
    values (v_dispute.id, auth.uid(), 'Resolution: ' || trim(p_note));
  end if;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, 'DISPUTED', v_new_order::text,
          case when p_outcome = 'REFUND'
               then 'Admin resolved dispute: buyer refunded'
               else 'Admin resolved dispute: released to seller' end, auth.uid());
end; $$;
