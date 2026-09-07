-- =====================================================================
-- G2X DEMO DATA  (safe to remove later — run supabase/demo_cleanup.sql)
-- Run AFTER migration 0016. Creates demo players, tournaments, results,
-- a featured player and wires the homepage featured tournament so every
-- gaming feature is visibly populated. Idempotent (on conflict do nothing).
-- Everything is tagged: tournament ids 'DEMO-%' and emails '%@g2x.demo'.
-- =====================================================================

-- ---------- 1) DEMO PLAYERS (auth users → auto profile via trigger) ----------
insert into auth.users
  (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
   created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000','11111111-1111-4111-8111-111111111111','authenticated','authenticated','cr7kano@g2x.demo',    crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"CR7 Kano"}'),
  ('00000000-0000-0000-0000-000000000000','22222222-2222-4222-8222-222222222222','authenticated','authenticated','zlatan@g2x.demo',     crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"Zlatan9ja"}'),
  ('00000000-0000-0000-0000-000000000000','33333333-3333-4333-8333-333333333333','authenticated','authenticated','messiah@g2x.demo',    crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"Messiah10"}'),
  ('00000000-0000-0000-0000-000000000000','44444444-4444-4444-8444-444444444444','authenticated','authenticated','kingpele@g2x.demo',   crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"KingPele"}'),
  ('00000000-0000-0000-0000-000000000000','55555555-5555-4555-8555-555555555555','authenticated','authenticated','naijabeast@g2x.demo', crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"NaijaBeast"}'),
  ('00000000-0000-0000-0000-000000000000','66666666-6666-4666-8666-666666666666','authenticated','authenticated','samba7@g2x.demo',     crypt('g2xdemo123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}','{"display_name":"Samba7"}')
on conflict (id) do nothing;

-- Fill in public profile details (profiles were auto-created by the trigger).
update public.profiles set country='Nigeria', state='Kano',    bio='eFootball grinder from Kano.'   where id='11111111-1111-4111-8111-111111111111';
update public.profiles set country='Nigeria', state='Lagos',   bio='Lagos street baller gone digital.' where id='22222222-2222-4222-8222-222222222222';
update public.profiles set country='Nigeria', state='Abuja',   bio='FCT tactician.'                   where id='33333333-3333-4333-8333-333333333333';
update public.profiles set country='Nigeria', state='Kaduna',  bio='Never lost a penalty shootout.'   where id='44444444-4444-4444-8444-444444444444';
update public.profiles set country='Nigeria', state='Kano',    bio='Counter-attack specialist.'       where id='55555555-5555-4555-8555-555555555555';
update public.profiles set country='Nigeria', state='Lagos',   bio='Rising star of the G2X scene.'     where id='66666666-6666-4666-8666-666666666666';

-- ---------- 2) DEMO TOURNAMENTS ----------
insert into public.tournaments
  (id, slug, name, game_slug, description, type, format, max_players, min_players,
   registration_opens_at, registration_closes_at, starts_at, ends_at,
   registration_fee, prize_pool, prize_type, prize_description,
   region, country, state, status, visibility, featured, points_win, points_draw, points_loss)
values
  ('DEMO-KANO','g2x-kano-cup','G2X Kano Cup','efootball',
   'The flagship eFootball championship in Kano. Six of the north''s best go head to head.',
   'cup','league',6,2,
   now()-interval '10 days', now()-interval '2 days', now()-interval '1 day', now()+interval '3 days',
   1000, 50000, 'cash', 'Trophy + N50,000 cash',
   'Northern Nigeria','Nigeria','Kano','LIVE','public', true, 3,1,0),

  ('DEMO-LAGOS','g2x-lagos-cup','G2X Lagos Cup','efootball',
   'Registration is OPEN for the Lagos showdown. Secure your slot before the deadline.',
   'cup','league',16,2,
   now()-interval '1 day', now()+interval '5 days', now()+interval '7 days', now()+interval '10 days',
   1500, 75000, 'cash', 'N75,000 prize pool + medals',
   'South West','Nigeria','Lagos','REGISTRATION_OPEN','public', false, 3,1,0),

  ('DEMO-ABUJA','g2x-abuja-cup','G2X Abuja Cup','pubg',
   'A free PUBG Mobile knockout tournament in the capital. Registration opens soon.',
   'cup','single_elim',32,2,
   now()+interval '3 days', now()+interval '10 days', now()+interval '12 days', now()+interval '13 days',
   0, null, 'trophy', 'Champion trophy + medals',
   'FCT','Nigeria','Abuja','UPCOMING','public', false, 3,1,0),

  ('DEMO-CHAMPS','g2x-champions-s1','G2X Champions Season 1','efootball',
   'The completed inaugural G2X national championship.',
   'championship','league',4,2,
   now()-interval '30 days', now()-interval '20 days', now()-interval '18 days', now()-interval '3 days',
   2000, 100000, 'cash', 'N100,000 + trophy',
   'Nigeria','Nigeria', null, 'COMPLETED','public', false, 3,1,0)
on conflict (id) do nothing;

-- ---------- 3) REGISTRATIONS ----------
-- Kano Cup: all 6 confirmed (paid).
insert into public.tournament_registrations (tournament_id, player_id, registration_fee, amount_paid, payment_status, status, confirmed_at)
values
  ('DEMO-KANO','11111111-1111-4111-8111-111111111111',1000,1000,'confirmed','confirmed',now()),
  ('DEMO-KANO','22222222-2222-4222-8222-222222222222',1000,1000,'confirmed','confirmed',now()),
  ('DEMO-KANO','33333333-3333-4333-8333-333333333333',1000,1000,'confirmed','confirmed',now()),
  ('DEMO-KANO','44444444-4444-4444-8444-444444444444',1000,1000,'confirmed','confirmed',now()),
  ('DEMO-KANO','55555555-5555-4555-8555-555555555555',1000,1000,'confirmed','confirmed',now()),
  ('DEMO-KANO','66666666-6666-4666-8666-666666666666',1000,1000,'confirmed','confirmed',now())
on conflict (tournament_id, player_id) do nothing;

-- Champions Season 1: 4 confirmed (paid).
insert into public.tournament_registrations (tournament_id, player_id, registration_fee, amount_paid, payment_status, status, confirmed_at)
values
  ('DEMO-CHAMPS','11111111-1111-4111-8111-111111111111',2000,2000,'confirmed','confirmed',now()),
  ('DEMO-CHAMPS','22222222-2222-4222-8222-222222222222',2000,2000,'confirmed','confirmed',now()),
  ('DEMO-CHAMPS','33333333-3333-4333-8333-333333333333',2000,2000,'confirmed','confirmed',now()),
  ('DEMO-CHAMPS','44444444-4444-4444-8444-444444444444',2000,2000,'confirmed','confirmed',now())
on conflict (tournament_id, player_id) do nothing;

-- Lagos Cup: one PENDING registration to demo the admin verify workflow.
insert into public.tournament_registrations (tournament_id, player_id, registration_fee, amount_paid, payment_reference, payment_status, status)
values
  ('DEMO-LAGOS','66666666-6666-4666-8666-666666666666',1500,0,'DEMO-TRANSFER-001','pending','pending')
on conflict (tournament_id, player_id) do nothing;

-- ---------- 4) MATCHES / RESULTS ----------
-- Kano Cup: matchdays 1-2 completed, matchday 3 scheduled.
insert into public.matches (tournament_id, round, home_id, away_id, home_score, away_score, status, winner_id, scheduled_at)
values
  ('DEMO-KANO',1,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',3,1,'completed','11111111-1111-4111-8111-111111111111', now()-interval '20 hours'),
  ('DEMO-KANO',1,'33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444',2,2,'completed',null,                                   now()-interval '20 hours'),
  ('DEMO-KANO',1,'55555555-5555-4555-8555-555555555555','66666666-6666-4666-8666-666666666666',0,1,'completed','66666666-6666-4666-8666-666666666666', now()-interval '20 hours'),
  ('DEMO-KANO',2,'11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',2,0,'completed','11111111-1111-4111-8111-111111111111', now()-interval '4 hours'),
  ('DEMO-KANO',2,'22222222-2222-4222-8222-222222222222','55555555-5555-4555-8555-555555555555',1,1,'completed',null,                                   now()-interval '4 hours'),
  ('DEMO-KANO',2,'44444444-4444-4444-8444-444444444444','66666666-6666-4666-8666-666666666666',3,2,'completed','44444444-4444-4444-8444-444444444444', now()-interval '4 hours'),
  ('DEMO-KANO',3,'11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444',null,null,'scheduled',null, now()+interval '1 day'),
  ('DEMO-KANO',3,'22222222-2222-4222-8222-222222222222','66666666-6666-4666-8666-666666666666',null,null,'scheduled',null, now()+interval '1 day'),
  ('DEMO-KANO',3,'33333333-3333-4333-8333-333333333333','55555555-5555-4555-8555-555555555555',null,null,'scheduled',null, now()+interval '1 day')
on conflict do nothing;

-- Champions Season 1: full mini-league, all completed (CR7 Kano wins).
insert into public.matches (tournament_id, round, home_id, away_id, home_score, away_score, status, winner_id, scheduled_at)
values
  ('DEMO-CHAMPS',1,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',2,0,'completed','11111111-1111-4111-8111-111111111111', now()-interval '17 days'),
  ('DEMO-CHAMPS',1,'33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444',1,3,'completed','44444444-4444-4444-8444-444444444444', now()-interval '17 days'),
  ('DEMO-CHAMPS',2,'11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',2,1,'completed','11111111-1111-4111-8111-111111111111', now()-interval '12 days'),
  ('DEMO-CHAMPS',2,'22222222-2222-4222-8222-222222222222','44444444-4444-4444-8444-444444444444',0,0,'completed',null,                                   now()-interval '12 days'),
  ('DEMO-CHAMPS',3,'11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444',3,1,'completed','11111111-1111-4111-8111-111111111111', now()-interval '5 days'),
  ('DEMO-CHAMPS',3,'22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333',1,2,'completed','33333333-3333-4333-8333-333333333333', now()-interval '5 days')
on conflict do nothing;

-- ---------- 5) FEATURED PLAYER ----------
insert into public.featured_players (player_id, title, game_slug, achievement, description, featured_until, is_active)
values
  ('11111111-1111-4111-8111-111111111111','Player of the Month','efootball','G2X Kano Cup front-runner',
   'Unbeaten at the top of the Kano Cup and reigning Champions Season 1 winner.', now()+interval '30 days', true)
on conflict do nothing;

-- ---------- 6) HOMEPAGE: feature the Kano Cup + ensure sections on ----------
update public.homepage_settings
set featured_tournament_id='DEMO-KANO',
    show_live=true, show_tournaments=true, show_players=true,
    show_winners=true, show_marketplace=true, show_community=true,
    updated_at=now()
where id=1;

-- Done. View the site: homepage, /compete, /players, /admin/tournaments.
