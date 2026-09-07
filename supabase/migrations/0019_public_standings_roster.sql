-- =====================================================================
-- 0019_public_standings_roster.sql
-- G2X Arena rebuild: make tournaments publicly discoverable.
--
-- Problem: tournament_standings() ran as SQL STABLE (invoker rights), so it
-- read tournament_registrations under the caller's RLS. Logged-out visitors
-- (and non-participants) could not read registrations -> empty standings and
-- no player roster. Bilal wants tournaments publicly viewable (SEO/discovery)
-- while ACTIONS stay gated.
--
-- Fix (additive, low risk, idempotent):
--   1. Redeclare tournament_standings() as SECURITY DEFINER (same body) so the
--      public league table computes for everyone.
--   2. Add tournament_players() SECURITY DEFINER = public-safe confirmed roster
--      for PUBLIC tournaments only (name / username / avatar / country, plus
--      basic W/played derived nowhere sensitive). Never exposes email/phone/
--      payment. Private tournaments return nothing to non-managers.
-- =====================================================================

-- 1) Public standings ---------------------------------------------------
create or replace function public.tournament_standings(tid text)
returns table (
  player_id uuid,
  display_name text,
  username text,
  avatar_url text,
  played int,
  wins int,
  draws int,
  losses int,
  goals_for int,
  goals_against int,
  goal_difference int,
  points int
) language sql stable security definer set search_path = public as $$
  with cfg as (
    select points_win, points_draw, points_loss from public.tournaments where id = tid
  ),
  parts as (
    select r.player_id
    from public.tournament_registrations r
    where r.tournament_id = tid and r.status = 'confirmed'
  ),
  results as (
    select m.home_id as pid, m.home_score as gf, m.away_score as ga
    from public.matches m
    where m.tournament_id = tid and m.status = 'completed'
      and m.home_id is not null and m.home_score is not null and m.away_score is not null
    union all
    select m.away_id as pid, m.away_score as gf, m.home_score as ga
    from public.matches m
    where m.tournament_id = tid and m.status = 'completed'
      and m.away_id is not null and m.home_score is not null and m.away_score is not null
  ),
  agg as (
    select
      p.player_id as pid,
      count(r.pid)::int as played,
      coalesce(sum((r.gf > r.ga)::int),0)::int as wins,
      coalesce(sum((r.gf = r.ga)::int),0)::int as draws,
      coalesce(sum((r.gf < r.ga)::int),0)::int as losses,
      coalesce(sum(r.gf),0)::int as goals_for,
      coalesce(sum(r.ga),0)::int as goals_against
    from parts p
    left join results r on r.pid = p.player_id
    group by p.player_id
  )
  select
    a.pid,
    pr.display_name,
    pr.username,
    pr.avatar_url,
    a.played, a.wins, a.draws, a.losses,
    a.goals_for, a.goals_against,
    (a.goals_for - a.goals_against) as goal_difference,
    (a.wins * cfg.points_win + a.draws * cfg.points_draw + a.losses * cfg.points_loss) as points
  from agg a
  cross join cfg
  left join public.profiles pr on pr.id = a.pid
  order by points desc, goal_difference desc, goals_for desc;
$$;

-- 2) Public confirmed roster -------------------------------------------
create or replace function public.tournament_players(tid text)
returns table (
  player_id uuid,
  display_name text,
  username text,
  avatar_url text,
  country text,
  joined_at timestamptz
) language sql stable security definer set search_path = public as $$
  select
    r.player_id,
    pr.display_name,
    pr.username,
    pr.avatar_url,
    pr.country,
    r.created_at as joined_at
  from public.tournament_registrations r
  join public.tournaments t on t.id = r.tournament_id
  left join public.profiles pr on pr.id = r.player_id
  where r.tournament_id = tid
    and r.status = 'confirmed'
    and t.visibility = 'public'
  order by r.created_at asc;
$$;

grant execute on function public.tournament_standings(text) to anon, authenticated;
grant execute on function public.tournament_players(text)   to anon, authenticated;

notify pgrst, 'reload schema';
