-- =====================================================================
-- 0029 — MANDATORY GAMING-PROFILE ONBOARDING
-- Adds profiles.onboarded. New signups start false and are blocked from the
-- dashboard until they complete /create-gaming-profile. Existing users are
-- backfilled to true so they're never forced through onboarding.
-- Additive + idempotent.
-- =====================================================================

alter table public.profiles add column if not exists onboarded boolean not null default false;

-- Everyone who already exists is considered onboarded.
update public.profiles set onboarded = true where onboarded = false;

notify pgrst, 'reload schema';
