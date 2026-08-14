-- =====================================================================
-- GM Marketplace — Migration 0003: listing media (photos + video)
-- Adds media_type to listing_images + creates the storage bucket + rules.
-- Run in Supabase SQL Editor.
-- =====================================================================

-- 1) Support photos AND videos on a listing
alter table public.listing_images
  add column if not exists media_type text not null default 'image';

-- 2) Public storage bucket for listing photos/videos (50 MB per file)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-media', 'listing-media', true, 52428800,
  array['image/jpeg','image/jpg','image/png','image/webp','image/gif',
        'video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 3) Storage access rules
-- Anyone can VIEW listing media (needed to show photos publicly).
drop policy if exists "listing_media_public_read" on storage.objects;
create policy "listing_media_public_read" on storage.objects
  for select using (bucket_id = 'listing-media');

-- Logged-in users can UPLOAD only into their own folder (named by their user id).
drop policy if exists "listing_media_user_insert" on storage.objects;
create policy "listing_media_user_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update/delete only their own files.
drop policy if exists "listing_media_user_update" on storage.objects;
create policy "listing_media_user_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'listing-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "listing_media_user_delete" on storage.objects;
create policy "listing_media_user_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'listing-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
