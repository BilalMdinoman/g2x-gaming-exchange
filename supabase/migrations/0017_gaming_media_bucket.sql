-- =====================================================================
-- G2X — Migration 0017: gaming-media storage bucket
-- Public bucket for tournament posters/banners, homepage banner and
-- featured-player photos. Uploaded from the user's device (no URLs).
-- Mirrors the existing listing-media RLS (public read; authenticated
-- users write only inside their own {uid}/… folder). Idempotent.
-- Run in Supabase SQL Editor.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gaming-media', 'gaming-media', true, 26214400,
  array['image/png','image/jpeg','image/jpg','image/webp','image/gif']
)
on conflict (id) do nothing;

drop policy if exists "gaming-media public read" on storage.objects;
create policy "gaming-media public read" on storage.objects
  for select using (bucket_id = 'gaming-media');

drop policy if exists "gaming-media auth insert" on storage.objects;
create policy "gaming-media auth insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gaming-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "gaming-media auth update" on storage.objects;
create policy "gaming-media auth update" on storage.objects
  for update to authenticated
  using (bucket_id = 'gaming-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "gaming-media auth delete" on storage.objects;
create policy "gaming-media auth delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'gaming-media' and (storage.foldername(name))[1] = auth.uid()::text);
