-- =====================================================================
-- G2X — Migration 0020: PRIZE RULES + PRIZE CLAIMS + PAYOUTS (spec §17-19)
-- Adds the real winner-prize-claim flow on top of the gaming platform.
--   • tournaments.prizes  — configurable 1st/2nd/3rd (etc.) breakdown (jsonb)
--   • prize_claims        — a winner's payout claim (bank details + status)
--   • tournament_prizes() — resolved prize table (falls back to prize_pool→1st)
--   • get_my_prize()      — the caller's eligible prize for a COMPLETED cup
--   • claim_prize()       — winner submits payout details → 'pending'
--   • mark_prize_paid()   — manager marks paid (reference + proof) → notifies
--   • reject_prize_claim()— manager rejects a claim → notifies
--
-- 100% ADDITIVE + IDEMPOTENT. Depends on 0016 (gaming) + 0011 (notify_*).
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

-- ---- 1. Prize breakdown on the tournament (spec §17) ----------------
-- Array of { "position": 1, "amount": 20000, "label": "1st Place" }.
-- Empty [] means "use prize_pool for 1st place only" (see tournament_prizes).
alter table public.tournaments
  add column if not exists prizes jsonb not null default '[]'::jsonb;

-- ---- 2. Prize claims -------------------------------------------------
create table if not exists public.prize_claims (
  id uuid primary key default gen_random_uuid(),
  tournament_id text not null references public.tournaments(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  position int not null,
  amount integer not null default 0,
  account_name text,
  bank_name text,
  account_number text,
  phone text,
  -- pending | paid | rejected
  status text not null default 'pending',
  reference text,
  proof_url text,
  note text,
  paid_by uuid references public.profiles(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, player_id)
);
create index if not exists prize_claims_tournament_idx on public.prize_claims(tournament_id);
create index if not exists prize_claims_player_idx on public.prize_claims(player_id);
create index if not exists prize_claims_status_idx on public.prize_claims(status);

drop trigger if exists prize_claims_updated_at on public.prize_claims;
create trigger prize_claims_updated_at before update on public.prize_claims
  for each row execute function public.set_updated_at();

-- ---- 3. Resolved prize table for a tournament -----------------------
-- Reads tournaments.prizes; if empty, falls back to a single cash prize
-- (prize_pool → 1st place) so a simple tournament still pays out.
create or replace function public.tournament_prizes(p_tid text)
returns table ("position" int, amount int, label text)
language plpgsql stable set search_path = public as $$
declare t record;
begin
  select prizes, prize_pool, prize_type into t from public.tournaments where id = p_tid;
  if t is null then return; end if;

  if jsonb_typeof(t.prizes) = 'array' and jsonb_array_length(t.prizes) > 0 then
    return query
      select (e->>'position')::int,
             coalesce((e->>'amount')::int, 0),
             coalesce(e->>'label', 'Prize')
      from jsonb_array_elements(t.prizes) e
      order by (e->>'position')::int;
  elsif coalesce(t.prize_type, 'cash') = 'cash' and coalesce(t.prize_pool, 0) > 0 then
    return query select 1, t.prize_pool, '1st Place';
  end if;
end; $$;

-- ---- 4. The caller's eligible prize for a COMPLETED tournament ------
-- Final ranking = tournament_standings order. A player is eligible if their
-- rank matches a prize position. Also reports any existing claim.
create or replace function public.get_my_prize(p_tid text)
returns table ("position" int, amount int, label text, claim_id uuid, claim_status text)
language plpgsql security definer stable set search_path = public as $$
declare v_uid uuid := auth.uid(); v_status text;
begin
  if v_uid is null then return; end if;
  select status into v_status from public.tournaments where id = p_tid;
  if v_status is distinct from 'COMPLETED' then return; end if;

  return query
  with ranked as (
    select s.player_id,
           row_number() over (order by s.points desc, s.goal_difference desc, s.goals_for desc) as pos
    from public.tournament_standings(p_tid) s
  ),
  pz as (select * from public.tournament_prizes(p_tid)),
  mine as (
    select p.position, p.amount, p.label
    from ranked r
    join pz p on p.position = r.pos
    where r.player_id = v_uid
  )
  select m.position, m.amount, m.label, c.id, c.status
  from mine m
  left join public.prize_claims c on c.tournament_id = p_tid and c.player_id = v_uid;
end; $$;

-- ---- 5. Winner submits a payout claim ------------------------------
-- Recomputes eligibility server-side (never trusts the client for amount).
create or replace function public.claim_prize(
  p_tid text,
  p_account_name text,
  p_bank_name text,
  p_account_number text,
  p_phone text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_pos int; v_amount int; v_id uuid; v_name text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  select position, amount into v_pos, v_amount
  from public.get_my_prize(p_tid) limit 1;
  if v_pos is null then raise exception 'You are not eligible to claim a prize for this tournament'; end if;

  if exists (select 1 from public.prize_claims where tournament_id = p_tid and player_id = v_uid) then
    raise exception 'You have already submitted a claim for this tournament';
  end if;

  insert into public.prize_claims
    (tournament_id, player_id, position, amount, account_name, bank_name, account_number, phone)
  values
    (p_tid, v_uid, v_pos, v_amount, nullif(trim(p_account_name),''), nullif(trim(p_bank_name),''),
     nullif(trim(p_account_number),''), nullif(trim(p_phone),''))
  returning id into v_id;

  select name into v_name from public.tournaments where id = p_tid;
  perform public.notify_admins(
    'gaming',
    'Prize claim submitted',
    coalesce(v_name,'A tournament') || ' — a winner submitted a payout claim of ' || public.fmt_naira(v_amount) || '.',
    '/admin/prizes'
  );
  return v_id;
end; $$;

-- ---- 6. Manager marks a claim paid ---------------------------------
create or replace function public.mark_prize_paid(
  p_claim_id uuid, p_reference text, p_proof_url text
) returns void language plpgsql security definer set search_path = public as $$
declare c record; v_name text;
begin
  select * into c from public.prize_claims where id = p_claim_id;
  if c is null then raise exception 'Claim not found'; end if;
  if not public.can_manage_tournament(c.tournament_id) then
    raise exception 'Not authorised to manage this tournament';
  end if;
  if c.status = 'paid' then raise exception 'This claim is already paid'; end if;

  update public.prize_claims set
    status = 'paid',
    reference = nullif(trim(p_reference),''),
    proof_url = coalesce(nullif(trim(p_proof_url),''), proof_url),
    paid_by = auth.uid(),
    paid_at = now()
  where id = p_claim_id;

  select name into v_name from public.tournaments where id = c.tournament_id;
  perform public.notify_user(
    c.player_id,
    'gaming',
    'Prize paid 🎉',
    'Your prize of ' || public.fmt_naira(c.amount) || ' for ' || coalesce(v_name,'the tournament') || ' has been paid.',
    '/dashboard'
  );
end; $$;

-- ---- 7. Manager rejects a claim ------------------------------------
create or replace function public.reject_prize_claim(
  p_claim_id uuid, p_note text
) returns void language plpgsql security definer set search_path = public as $$
declare c record; v_name text;
begin
  select * into c from public.prize_claims where id = p_claim_id;
  if c is null then raise exception 'Claim not found'; end if;
  if not public.can_manage_tournament(c.tournament_id) then
    raise exception 'Not authorised to manage this tournament';
  end if;

  update public.prize_claims set
    status = 'rejected',
    note = nullif(trim(p_note),''),
    paid_by = auth.uid()
  where id = p_claim_id;

  select name into v_name from public.tournaments where id = c.tournament_id;
  perform public.notify_user(
    c.player_id,
    'gaming',
    'Prize claim needs attention',
    'Your prize claim for ' || coalesce(v_name,'the tournament') || ' was not approved. ' || coalesce(nullif(trim(p_note),''), 'Please contact support.'),
    '/arena'
  );
end; $$;

-- =====================================================================
-- ROW LEVEL SECURITY — reads only; all writes go through the fns above.
-- =====================================================================
alter table public.prize_claims enable row level security;

drop policy if exists "prize_claims player read own" on public.prize_claims;
create policy "prize_claims player read own" on public.prize_claims
  for select using (auth.uid() = player_id);

drop policy if exists "prize_claims manager read" on public.prize_claims;
create policy "prize_claims manager read" on public.prize_claims
  for select using (public.can_manage_tournament(tournament_id));

-- =====================================================================
-- DONE — prize claim + payout layer installed.
-- =====================================================================
