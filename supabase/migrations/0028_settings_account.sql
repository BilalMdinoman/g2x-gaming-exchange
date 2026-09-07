-- =====================================================================
-- 0028 — SETTINGS / SELLING PROFILE / ACCOUNT
-- Selling profile is an EXTENSION of the one gaming profile: it only adds
-- selling-specific fields (seller_bio + an is_seller flag). Identity (name,
-- username, photo) stays the single profiles record. Bank stays private in
-- payout_details. Plus notification preferences + self-service delete.
-- Additive + idempotent.
-- =====================================================================

alter table public.profiles add column if not exists seller_bio text;
alter table public.profiles add column if not exists is_seller boolean not null default false;
alter table public.profiles add column if not exists notify_tournaments boolean not null default true;
alter table public.profiles add column if not exists notify_marketplace boolean not null default true;
alter table public.profiles add column if not exists notify_announcements boolean not null default true;

-- Self-service account deletion. Cascades gaming data; RAISES if the user
-- still has marketplace transactions (RESTRICT FKs) — the app surfaces that.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;

notify pgrst, 'reload schema';
