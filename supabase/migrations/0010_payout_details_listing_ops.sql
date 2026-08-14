-- =====================================================================
-- GM / G2X — Migration 0010:
--  • seller payout (bank) details  • payout proof-of-payment upload
--  • "a SOLD listing can never change again" guarantee
-- Run in Supabase SQL Editor AFTER 0009.
-- =====================================================================

-- ---------- Seller payout / bank details (PRIVATE: seller + admin only) ----------
create table if not exists public.payout_details (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  bank_name text,
  account_name text,
  account_number text,
  updated_at timestamptz not null default now()
);

alter table public.payout_details enable row level security;
drop policy if exists "payout_details read" on public.payout_details;
create policy "payout_details read" on public.payout_details
  for select using (seller_id = auth.uid() or public.is_admin());
drop policy if exists "payout_details upsert own" on public.payout_details;
create policy "payout_details upsert own" on public.payout_details
  for insert with check (seller_id = auth.uid());
drop policy if exists "payout_details update own" on public.payout_details;
create policy "payout_details update own" on public.payout_details
  for update using (seller_id = auth.uid()) with check (seller_id = auth.uid());

-- ---------- Proof of payment on each payout ----------
alter table public.payouts add column if not exists proof_url text;

-- Public bucket for payout receipts (unguessable paths)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payout-proofs', 'payout-proofs', true, 10485760,
  array['image/jpeg','image/jpg','image/png','image/webp','image/gif','application/pdf'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "payout_proofs_read" on storage.objects;
create policy "payout_proofs_read" on storage.objects
  for select using (bucket_id = 'payout-proofs');
drop policy if exists "payout_proofs_insert" on storage.objects;
create policy "payout_proofs_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payout-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- record_payout now accepts a proof url ----------
-- Drop the old 3-arg version from 0009 so there's no ambiguous overload.
drop function if exists public.record_payout(uuid, integer, text);
create or replace function public.record_payout(
  p_seller_id uuid, p_amount integer, p_reference text, p_proof_url text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Amount must be greater than zero'; end if;
  if not exists (select 1 from profiles where id = p_seller_id) then
    raise exception 'Seller not found'; end if;

  insert into payouts (seller_id, amount, reference, proof_url, created_by)
  values (p_seller_id, p_amount, nullif(trim(p_reference), ''), nullif(trim(p_proof_url), ''), auth.uid());
end; $$;

-- ---------- payout_summary now also returns the seller's bank details ----------
-- Drop first: the return type changes (3 new columns), which create-or-replace can't do.
drop function if exists public.payout_summary();
create or replace function public.payout_summary()
returns table (
  seller_id uuid, display_name text, avatar_url text,
  earned bigint, paid bigint, balance bigint,
  bank_name text, account_name text, account_number text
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
         (coalesce(e.amt, 0) - coalesce(pd.amt, 0)),
         d.bank_name, d.account_name, d.account_number
  from profiles pr
  join earned e on e.seller_id = pr.id
  left join paid pd on pd.seller_id = pr.id
  left join payout_details d on d.seller_id = pr.id
  order by (coalesce(e.amt, 0) - coalesce(pd.amt, 0)) desc;
end; $$;

-- ---------- A SOLD listing can never be changed again (except by admin) ----------
create or replace function public.protect_sold_listing()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if OLD.status = 'SOLD' and not public.is_admin() then
    raise exception 'A sold listing is final and cannot be changed';
  end if;
  return NEW;
end; $$;

drop trigger if exists listings_protect_sold on public.listings;
create trigger listings_protect_sold
  before update on public.listings
  for each row execute function public.protect_sold_listing();
