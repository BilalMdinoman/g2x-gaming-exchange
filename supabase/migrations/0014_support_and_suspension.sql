-- =====================================================================
-- GM / G2X — Migration 0014: live support chat (AI + human) + suspensions
-- Run in Supabase SQL Editor AFTER 0011 (uses notify_admins from 0011).
-- =====================================================================

-- ---------- SUSPENSIONS ----------
-- profiles.is_suspended already exists (0001). Add a reason for transparency.
alter table public.profiles
  add column if not exists suspension_reason text,
  add column if not exists suspended_at timestamptz;

-- Admin suspends / unsuspends a user (profiles RLS only allows self-update,
-- so this runs as SECURITY DEFINER with an admin check).
create or replace function public.set_user_suspended(
  p_user_id uuid, p_suspended boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update profiles set
    is_suspended = p_suspended,
    suspension_reason = case when p_suspended then nullif(trim(p_reason), '') else null end,
    suspended_at = case when p_suspended then now() else null end
  where id = p_user_id;

  if p_suspended then
    perform notify_user(p_user_id, 'order', 'Your account was suspended',
      coalesce('Reason: ' || nullif(trim(p_reason), ''), 'Your account has been suspended.')
      || ' You can request a review from your dashboard.', '/dashboard');
  else
    perform notify_user(p_user_id, 'order', 'Your suspension was lifted',
      'Good news, your account is active again. Welcome back to G2X.', '/dashboard');
  end if;
end; $$;

-- ---------- SUPPORT CHATS ----------
-- One conversation. Starts talking to the AI bot; can be handed to a human.
do $$ begin
  create type support_status as enum ('bot', 'waiting_human', 'live', 'closed');
exception when duplicate_object then null; end $$;

create table if not exists public.support_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status support_status not null default 'bot',
  assigned_admin uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_chats_user_idx on public.support_chats(user_id, updated_at desc);
create index if not exists support_chats_status_idx on public.support_chats(status);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.support_chats(id) on delete cascade,
  sender text not null check (sender in ('user', 'bot', 'admin', 'system')),
  body text,
  attachment_url text,
  attachment_type text,               -- 'image'
  created_at timestamptz not null default now()
);
create index if not exists support_messages_chat_idx on public.support_messages(chat_id, created_at);

-- ---------- RLS ----------
alter table public.support_chats enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "support_chats read" on public.support_chats;
create policy "support_chats read" on public.support_chats
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "support_chats insert own" on public.support_chats;
create policy "support_chats insert own" on public.support_chats
  for insert with check (user_id = auth.uid());

drop policy if exists "support_chats update" on public.support_chats;
create policy "support_chats update" on public.support_chats
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "support_messages read" on public.support_messages;
create policy "support_messages read" on public.support_messages
  for select using (exists (
    select 1 from public.support_chats c
    where c.id = chat_id and (c.user_id = auth.uid() or public.is_admin())
  ));

-- The chat owner may post into their own chat; admins may post into any chat.
drop policy if exists "support_messages insert" on public.support_messages;
create policy "support_messages insert" on public.support_messages
  for insert with check (
    public.is_admin() or exists (
      select 1 from public.support_chats c
      where c.id = chat_id and c.user_id = auth.uid()
    )
  );

-- ---------- Notify admins when a user asks for a human ----------
create or replace function public.tg_notify_support_human()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if NEW.status = 'waiting_human' and (TG_OP = 'INSERT' or OLD.status <> 'waiting_human') then
    perform notify_admins('order', 'Someone needs live support',
      'A user asked to talk to a human in support. Tap to take over.',
      '/admin/support');
  end if;
  return NEW;
end; $$;

drop trigger if exists support_chats_notify on public.support_chats;
create trigger support_chats_notify
  after insert or update of status on public.support_chats
  for each row execute function public.tg_notify_support_human();

-- ---------- Storage: support photo uploads (public bucket, unguessable paths) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-media', 'support-media', true, 10485760,
  array['image/jpeg','image/jpg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "support_media_read" on storage.objects;
create policy "support_media_read" on storage.objects
  for select using (bucket_id = 'support-media');
drop policy if exists "support_media_insert" on storage.objects;
create policy "support_media_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'support-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Block suspended users from buying (redefines 0004 create_order) ----------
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

  select * into v_set from platform_settings where id = 1;
  v_fee := round(v_listing.price * coalesce(v_set.commission_percentage,0) / 100.0 + coalesce(v_set.commission_flat,0));

  insert into orders (buyer_id, seller_id, listing_id, price, platform_fee, total, status)
  values (v_buyer, v_listing.seller_id, v_listing.id, v_listing.price, v_fee, v_listing.price + v_fee, 'AWAITING_PAYMENT')
  returning id into v_id;

  insert into order_events (order_id, from_status, to_status, note, actor)
  values (v_id, null, 'AWAITING_PAYMENT', 'Order created', v_buyer);
  return v_id;
end; $$;

-- ---------- Realtime so both sides see messages instantly ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='support_messages') then
    alter publication supabase_realtime add table public.support_messages;
  end if;
  if not exists (select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='support_chats') then
    alter publication supabase_realtime add table public.support_chats;
  end if;
end $$;
