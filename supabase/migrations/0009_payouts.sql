-- =====================================================================
-- GM / G2X — Migration 0009: seller payouts (spec §22)
-- Manual payout records: after a sale COMPLETES the seller is owed the
-- account price (platform keeps its commission). An admin records each
-- payout they send; balance = earned − paid. All writes via SECURITY
-- DEFINER functions. Run in Supabase SQL Editor.
-- =====================================================================

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id),
  amount integer not null check (amount > 0),
  reference text,                       -- bank ref / note for this payout
  created_by uuid,                      -- admin who recorded it
  created_at timestamptz not null default now()
);
create index if not exists payouts_seller_idx on public.payouts(seller_id);

alter table public.payouts enable row level security;
drop policy if exists "payouts read" on public.payouts;
create policy "payouts read" on public.payouts
  for select using (seller_id = auth.uid() or public.is_admin());
-- writes go through record_payout() only

-- ---------- Admin records a payout to a seller ----------
create or replace function public.record_payout(
  p_seller_id uuid, p_amount integer, p_reference text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Amount must be greater than zero'; end if;
  if not exists (select 1 from profiles where id = p_seller_id) then
    raise exception 'Seller not found'; end if;

  insert into payouts (seller_id, amount, reference, created_by)
  values (p_seller_id, p_amount, nullif(trim(p_reference), ''), auth.uid());
end; $$;

-- ---------- Per-seller earned / paid / balance (admin queue) ----------
create or replace function public.payout_summary()
returns table (
  seller_id uuid,
  display_name text,
  avatar_url text,
  earned bigint,
  paid bigint,
  balance bigint
) language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  return query
  with earned as (
    select o.seller_id, coalesce(sum(o.price), 0)::bigint amt
    from orders o where o.status = 'COMPLETED' group by o.seller_id
  ),
  paid as (
    select p.seller_id, coalesce(sum(p.amount), 0)::bigint amt
    from payouts p group by p.seller_id
  )
  select pr.id, pr.display_name, pr.avatar_url,
         coalesce(e.amt, 0), coalesce(pd.amt, 0),
         (coalesce(e.amt, 0) - coalesce(pd.amt, 0))
  from profiles pr
  join earned e on e.seller_id = pr.id           -- only sellers with completed sales
  left join paid pd on pd.seller_id = pr.id
  order by (coalesce(e.amt, 0) - coalesce(pd.amt, 0)) desc;
end; $$;

-- ---------- A seller's own earnings snapshot ----------
create or replace function public.my_earnings()
returns table (earned bigint, paid bigint, balance bigint)
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  return query
  select
    coalesce((select sum(price) from orders where seller_id = v_uid and status = 'COMPLETED'), 0)::bigint,
    coalesce((select sum(amount) from payouts where seller_id = v_uid), 0)::bigint,
    (coalesce((select sum(price) from orders where seller_id = v_uid and status = 'COMPLETED'), 0)
     - coalesce((select sum(amount) from payouts where seller_id = v_uid), 0))::bigint;
end; $$;
