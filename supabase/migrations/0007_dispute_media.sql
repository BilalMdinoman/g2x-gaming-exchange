-- =====================================================================
-- GM Marketplace — Migration 0007: dispute chat attachments
-- Adds photo + voice-note support to dispute messages so the thread is a
-- real chat. Run in Supabase SQL Editor AFTER 0006.
-- =====================================================================

-- 1) A dispute message can carry one attachment (photo or voice note)
alter table public.dispute_messages
  add column if not exists attachment_url text,
  add column if not exists attachment_type text;   -- 'image' | 'audio'

-- 2) Public storage bucket for dispute attachments (25 MB per file)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dispute-media', 'dispute-media', true, 26214400,
  array['image/jpeg','image/jpg','image/png','image/webp','image/gif',
        'audio/webm','audio/ogg','audio/mpeg','audio/mp4','audio/wav']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 3) Storage access rules (mirror listing-media)
drop policy if exists "dispute_media_public_read" on storage.objects;
create policy "dispute_media_public_read" on storage.objects
  for select using (bucket_id = 'dispute-media');

drop policy if exists "dispute_media_user_insert" on storage.objects;
create policy "dispute_media_user_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'dispute-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "dispute_media_user_update" on storage.objects;
create policy "dispute_media_user_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'dispute-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "dispute_media_user_delete" on storage.objects;
create policy "dispute_media_user_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'dispute-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4) add_dispute_message now accepts an optional attachment.
--    Either a text body OR an attachment (or both) is required.
create or replace function public.add_dispute_message(
  p_order_id text,
  p_body text,
  p_attachment_url text default null,
  p_attachment_type text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare v_order record; v_dispute record; begin
  if coalesce(trim(p_body), '') = '' and coalesce(trim(p_attachment_url), '') = '' then
    raise exception 'Message cannot be empty';
  end if;
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if not (v_order.buyer_id = auth.uid() or v_order.seller_id = auth.uid() or public.is_admin()) then
    raise exception 'Not allowed to post here'; end if;

  select * into v_dispute from disputes where order_id = p_order_id;
  if not found then raise exception 'No dispute on this order'; end if;
  if v_dispute.status <> 'OPEN' then raise exception 'This dispute is already resolved'; end if;

  insert into dispute_messages (dispute_id, author_id, body, attachment_url, attachment_type)
  values (v_dispute.id, auth.uid(), coalesce(trim(p_body), ''),
          nullif(trim(p_attachment_url), ''), nullif(trim(p_attachment_type), ''));
end; $$;
