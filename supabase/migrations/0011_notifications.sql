-- =====================================================================
-- GM / G2X — Migration 0011: in-app notifications
-- A single notifications table, fed automatically by DB triggers on the
-- events that already work (orders, listings, disputes, payouts). Nothing
-- in the existing money/transaction functions is touched, so this cannot
-- break the order flow — the triggers just react to changes.
-- Run in Supabase SQL Editor AFTER 0010.
-- =====================================================================

-- ---------- NOTIFICATIONS ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,                 -- e.g. 'order','payment','delivery','dispute','payout','listing'
  title text not null,
  body text,
  link text,                          -- where clicking the notification goes
  read_at timestamptz,                -- null = unread
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx
  on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications(user_id) where read_at is null;

alter table public.notifications enable row level security;

-- Users read ONLY their own notifications.
drop policy if exists "notifications read own" on public.notifications;
create policy "notifications read own" on public.notifications
  for select using (user_id = auth.uid());

-- Users may update their own (only used to set read_at). No client inserts —
-- rows are created by the SECURITY DEFINER trigger functions below.
drop policy if exists "notifications update own" on public.notifications;
create policy "notifications update own" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications delete own" on public.notifications;
create policy "notifications delete own" on public.notifications
  for delete using (user_id = auth.uid());

-- =====================================================================
-- Helpers (SECURITY DEFINER so they can write a notification for ANY user,
-- e.g. notify the seller when the buyer pays, bypassing the read-own RLS).
-- =====================================================================
create or replace function public.notify_user(
  p_user uuid, p_type text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link);
end; $$;

-- Notify every admin (used for "new payment to verify", "new listing", disputes)
create or replace function public.notify_admins(
  p_type text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, type, title, body, link)
  select p.id, p_type, p_title, p_body, p_link
  from profiles p where p.role = 'admin';
end; $$;

-- Small helper: naira formatting for notification text
create or replace function public.fmt_naira(p_amount bigint)
returns text language sql immutable as $$
  select 'NGN ' || to_char(p_amount, 'FM999,999,999');
$$;

-- =====================================================================
-- TRIGGER 1: order status changes  → notify the right people
-- =====================================================================
create or replace function public.tg_notify_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_link text := '/dashboard/orders/' || NEW.id;
begin
  -- Only react when the status actually changed (or on insert)
  if TG_OP = 'UPDATE' and NEW.status = OLD.status then
    return NEW;
  end if;

  if NEW.status = 'PAYMENT_UNDER_REVIEW' then
    perform notify_admins('payment', 'Payment to verify',
      'Order ' || NEW.id || ' has a payment awaiting your review.', '/admin/payments');
    perform notify_user(NEW.buyer_id, 'payment', 'Payment received',
      'We got your payment proof for ' || NEW.id || '. It is under review.', v_link);

  elsif NEW.status = 'AWAITING_SELLER_DELIVERY' then
    perform notify_user(NEW.seller_id, 'delivery', 'Payment confirmed, deliver now',
      'Payment for ' || NEW.id || ' is confirmed. Please deliver the account.', v_link);
    perform notify_user(NEW.buyer_id, 'payment', 'Payment confirmed',
      'Your payment for ' || NEW.id || ' was confirmed. The seller will deliver shortly.', v_link);

  elsif NEW.status = 'PAYMENT_REJECTED' then
    perform notify_user(NEW.buyer_id, 'payment', 'Payment could not be confirmed',
      'Your payment proof for ' || NEW.id || ' was not accepted. Please check and resubmit.', v_link);

  elsif NEW.status = 'ACCOUNT_DELIVERED' then
    perform notify_user(NEW.buyer_id, 'delivery', 'Your account was delivered',
      'The seller delivered ' || NEW.id || '. Review it and confirm receipt.', v_link);

  elsif NEW.status = 'COMPLETED' then
    perform notify_user(NEW.seller_id, 'order', 'Sale completed',
      'Order ' || NEW.id || ' is complete. You earned ' || fmt_naira(NEW.price) || '.', v_link);
    perform notify_user(NEW.buyer_id, 'order', 'Order complete',
      'Order ' || NEW.id || ' is complete. Enjoy, and thanks for using G2X.', v_link);

  elsif NEW.status = 'DISPUTED' then
    perform notify_user(NEW.seller_id, 'dispute', 'A dispute was opened',
      'Order ' || NEW.id || ' has a dispute. Please respond in the thread.', v_link);
    perform notify_admins('dispute', 'Dispute opened',
      'Order ' || NEW.id || ' is now disputed and needs a decision.', '/admin/disputes');

  elsif NEW.status = 'REFUNDED' then
    perform notify_user(NEW.buyer_id, 'order', 'You were refunded',
      'Your dispute on ' || NEW.id || ' was resolved in your favour (refund).', v_link);
    perform notify_user(NEW.seller_id, 'order', 'Dispute resolved (refund)',
      'The dispute on ' || NEW.id || ' was resolved as a refund to the buyer.', v_link);

  elsif NEW.status = 'CANCELLED' then
    perform notify_user(NEW.seller_id, 'order', 'An order was cancelled',
      'Order ' || NEW.id || ' was cancelled before payment.', v_link);
  end if;

  return NEW;
end; $$;

drop trigger if exists orders_notify on public.orders;
create trigger orders_notify
  after insert or update of status on public.orders
  for each row execute function public.tg_notify_order_status();

-- =====================================================================
-- TRIGGER 2: listing review outcome  → notify the seller (+ admins on new)
-- =====================================================================
create or replace function public.tg_notify_listing_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'INSERT' then
    if NEW.status = 'PENDING_REVIEW' then
      perform notify_admins('listing', 'New listing to review',
        '"' || NEW.title || '" was submitted and is waiting for approval.', '/admin/listings');
    end if;
    return NEW;
  end if;

  if NEW.status = OLD.status then return NEW; end if;

  if NEW.status in ('ACTIVE','APPROVED') then
    perform notify_user(NEW.seller_id, 'listing', 'Your listing is live',
      '"' || NEW.title || '" was approved and is now on the marketplace.',
      '/listing/' || NEW.id);
  elsif NEW.status = 'REJECTED' then
    perform notify_user(NEW.seller_id, 'listing', 'Your listing needs changes',
      '"' || NEW.title || '" was not approved'
        || coalesce(': ' || NEW.rejection_reason, '') || '. You can edit and resubmit.',
      '/dashboard/listings/' || NEW.id || '/edit');
  end if;
  return NEW;
end; $$;

drop trigger if exists listings_notify on public.listings;
create trigger listings_notify
  after insert or update of status on public.listings
  for each row execute function public.tg_notify_listing_status();

-- =====================================================================
-- TRIGGER 3: new dispute message  → notify the other participants
-- =====================================================================
create or replace function public.tg_notify_dispute_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_order record; v_link text; begin
  select o.* into v_order
  from disputes d join orders o on o.id = d.order_id
  where d.id = NEW.dispute_id;
  if not found then return NEW; end if;
  v_link := '/dashboard/orders/' || v_order.id;

  -- Notify buyer & seller if they are not the author
  if NEW.author_id is distinct from v_order.buyer_id then
    perform notify_user(v_order.buyer_id, 'dispute', 'New message in your dispute',
      'There is a new reply on the dispute for ' || v_order.id || '.', v_link);
  end if;
  if NEW.author_id is distinct from v_order.seller_id then
    perform notify_user(v_order.seller_id, 'dispute', 'New message in a dispute',
      'There is a new reply on the dispute for ' || v_order.id || '.', v_link);
  end if;
  return NEW;
end; $$;

drop trigger if exists dispute_messages_notify on public.dispute_messages;
create trigger dispute_messages_notify
  after insert on public.dispute_messages
  for each row execute function public.tg_notify_dispute_message();

-- =====================================================================
-- TRIGGER 4: payout recorded  → notify the seller they've been paid
-- =====================================================================
create or replace function public.tg_notify_payout()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform notify_user(NEW.seller_id, 'payout', 'You have been paid',
    'G2X sent you a payout of ' || fmt_naira(NEW.amount) || '.', '/dashboard/earnings');
  return NEW;
end; $$;

drop trigger if exists payouts_notify on public.payouts;
create trigger payouts_notify
  after insert on public.payouts
  for each row execute function public.tg_notify_payout();
