-- =====================================================================
-- G2X — Migration 0018: registration info fields + player result submission
-- Additive + idempotent. Adds the real registration data a tournament
-- collects, and a secure way for participants to submit their own match
-- result (admin still verifies). Nothing existing is changed. Run in SQL Editor.
-- =====================================================================

-- ---- Registration info collected BEFORE payment (spec §6) ----
alter table public.tournament_registrations add column if not exists game_username text;
alter table public.tournament_registrations add column if not exists team_name text;
alter table public.tournament_registrations add column if not exists real_name text;
alter table public.tournament_registrations add column if not exists reg_country text;
alter table public.tournament_registrations add column if not exists reg_state text;

-- ---- Player-submitted match results (spec §8) ----
-- A participant proposes a score + evidence; the match goes to status
-- 'reported'. Standings only count 'completed', so an admin must confirm
-- (via the existing admin result entry) before it affects the table.
create or replace function public.submit_match_result(
  p_match_id uuid, p_home int, p_away int, p_evidence text
) returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from public.matches where id = p_match_id;
  if m is null then raise exception 'Match not found'; end if;
  if auth.uid() is null or (auth.uid() <> m.home_id and auth.uid() <> m.away_id) then
    raise exception 'Only the players in this match can submit its result';
  end if;
  if p_home is null or p_away is null or p_home < 0 or p_away < 0 then
    raise exception 'Enter both scores';
  end if;
  update public.matches set
    home_score = p_home,
    away_score = p_away,
    evidence_url = coalesce(p_evidence, evidence_url),
    status = 'reported',
    recorded_by = auth.uid(),
    updated_at = now()
  where id = p_match_id;
end; $$;
