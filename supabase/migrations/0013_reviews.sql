-- =====================================================================
-- GM / G2X — Migration 0013: reviews & ratings (spec §27)
-- A buyer can rate the seller once, after the order is COMPLETED. The
-- seller's average rating + review count on their profile are recomputed
-- automatically. Writes go through a SECURITY DEFINER function (no client
-- tampering). Run in Supabase SQL Editor AFTER 0011.
-- =====================================================================

-- Seller's number of reviews (avg lives in profiles.rating already).
alter table public.profiles
  add column if not exists review_count int not null default 0;

-- ---------- REVIEWS (one per order) ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),   -- the buyer
  seller_id uuid not null references public.profiles(id),
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists reviews_seller_idx on public.reviews(seller_id, created_at desc);

alter table public.reviews enable row level security;

-- Public read: ratings/reviews show on listings and seller profiles (incl. guests).
drop policy if exists "reviews public read" on public.reviews;
create policy "reviews public read" on public.reviews
  for select using (true);
-- writes go through submit_review() only

-- ---------- Buyer leaves a review after completion ----------
create or replace function public.submit_review(
  p_order_id text, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5'; end if;

  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'Only the buyer can review this order'; end if;
  if v_order.status <> 'COMPLETED' then raise exception 'You can only review a completed order'; end if;
  if exists (select 1 from reviews where order_id = p_order_id) then
    raise exception 'You already reviewed this order'; end if;

  insert into reviews (order_id, reviewer_id, seller_id, rating, comment)
  values (p_order_id, auth.uid(), v_order.seller_id, p_rating, nullif(trim(p_comment), ''));

  -- recompute the seller's average rating + count
  update profiles p set
    rating = coalesce((select round(avg(rating)::numeric, 1) from reviews where seller_id = p.id), 0),
    review_count = (select count(*) from reviews where seller_id = p.id)
  where p.id = v_order.seller_id;

  -- let the seller know
  perform notify_user(v_order.seller_id, 'order', 'You received a review',
    'A buyer left you a ' || p_rating || '-star review on ' || p_order_id || '.',
    '/dashboard/sales');
end; $$;
