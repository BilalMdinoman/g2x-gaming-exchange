-- =====================================================================
-- GM Marketplace — Migration 0002: backfill profile, set admin, seed listings
-- Safe to run once. Run in Supabase SQL Editor.
-- =====================================================================

-- 1) Backfill profiles for any existing users (created before the trigger)
insert into public.profiles (id, display_name, username)
select u.id,
       coalesce(u.raw_user_meta_data->>'display_name', split_part(u.email,'@',1)),
       split_part(u.email,'@',1) || '_' || substr(u.id::text,1,4)
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 2) Make the first (owner) account an admin + give it some reputation
update public.profiles
set role = 'admin', rating = 4.9, completed_transactions = 24
where id = (select id from auth.users order by created_at asc limit 1);

-- 3) Seed a few live listings owned by the owner account
with me as (select id from auth.users order by created_at asc limit 1)
insert into public.listings
  (seller_id, game_slug, title, price, platform, description, attributes, status, verified, featured)
select (select id from me), x.game_slug, x.title, x.price, x.platform, x.description,
       x.attributes::jsonb, 'ACTIVE', x.verified, x.featured
from (values
  ('efootball','eFootball Elite Account — Stacked Squad',15000,'Android',
   'Well-maintained eFootball account with five featured players and a high overall rating. Clean history, no bans. Full email access handed over on completion.',
   '{"Overall Rating":103,"Account Level":45,"Featured Players":5,"Coins":12000,"GP":480000}', true, true),
  ('pubg','PUBG Mobile — Conqueror Account, Rare Skins',42000,'Android / iOS',
   'High-tier PUBG Mobile account with mythic outfits and a Conqueror rank. Linked accounts removable on transfer.',
   '{"Account Level":71,"Rank":"Conqueror","Skins":"Glacier M416, Pharaoh X-Suit","Region":"Asia","Weapons":"Mythic set"}', true, true),
  ('efootball','eFootball Pro — Max Coins Bundle',24000,'iOS',
   'Loaded eFootball account with a large coin balance and strong squad depth. Verified seller with fast delivery.',
   '{"Overall Rating":101,"Account Level":40,"Featured Players":4,"Coins":25000,"GP":600000}', true, false),
  ('pubg','PUBG Mobile — Ace Tier, Season Rewards',18500,'Android',
   'Ace-tier PUBG Mobile account with several seasons of rewards and legendary outfits. Ready for immediate handover.',
   '{"Account Level":55,"Rank":"Ace","Skins":"Multiple legendary outfits","Region":"Asia","Weapons":"Upgraded AKM & M416"}', false, false)
) as x(game_slug,title,price,platform,description,attributes,verified,featured);
