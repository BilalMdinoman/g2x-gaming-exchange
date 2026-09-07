-- =====================================================================
-- G2X DEMO DATA CLEANUP — removes everything supabase/demo_seed.sql added.
-- Run in Supabase SQL Editor whenever you want the demo gone.
-- Safe: only touches DEMO-tagged rows and @g2x.demo accounts.
-- =====================================================================

-- Unlink the featured demo tournament from the homepage first.
update public.homepage_settings set featured_tournament_id = null
where featured_tournament_id like 'DEMO-%';

-- Deleting the tournaments cascades their registrations, matches and ledger.
delete from public.tournaments where id like 'DEMO-%';

-- Deleting the demo auth users cascades their profiles + featured_players rows.
delete from auth.users where email like '%@g2x.demo';

-- Belt-and-braces (in case any orphans remain).
delete from public.featured_players
where player_id in (
  '11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444',
  '55555555-5555-4555-8555-555555555555','66666666-6666-4666-8666-666666666666'
);

-- Done. Demo data removed.
