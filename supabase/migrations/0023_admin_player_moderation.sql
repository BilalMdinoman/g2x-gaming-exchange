-- =====================================================================
-- 0023 — ADMIN PLAYER MODERATION
-- Adds the server-side powers for the admin player page:
--   • delete a user account            (super admin)
--   • ban / reinstate in a tournament  (that tournament's manager)
--   • remove a registration entirely   (that tournament's manager)
-- Additive + idempotent (create or replace). Safe to re-run.
-- Suspension (block selling + joining) already exists via set_user_suspended.
-- =====================================================================

-- Hard-delete a user account (super admin only). Cascades the profile and all
-- gaming data (registrations/matches via ON DELETE CASCADE). If the user has
-- marketplace transactions (orders/reviews/payouts use RESTRICT foreign keys)
-- this RAISES — the app catches it and tells the admin to suspend instead.
create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can delete users';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot delete your own account';
  end if;
  delete from auth.users where id = p_user;
end;
$$;

-- Ban or reinstate a player in ONE tournament (manager of that tournament).
-- status: 'banned' (blocks re-join), 'confirmed' / 'pending' (reinstate).
create or replace function public.admin_set_registration_status(p_reg uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_tid text;
begin
  select tournament_id into v_tid from public.tournament_registrations where id = p_reg;
  if v_tid is null then raise exception 'Registration not found'; end if;
  if not public.can_manage_tournament(v_tid) then
    raise exception 'Not allowed to manage this tournament';
  end if;
  if p_status not in ('confirmed', 'pending', 'banned', 'removed') then
    raise exception 'Invalid status';
  end if;
  update public.tournament_registrations set status = p_status where id = p_reg;
end;
$$;

-- Remove a player's registration entirely (manager of that tournament).
create or replace function public.admin_remove_registration(p_reg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_tid text;
begin
  select tournament_id into v_tid from public.tournament_registrations where id = p_reg;
  if v_tid is null then return; end if;
  if not public.can_manage_tournament(v_tid) then
    raise exception 'Not allowed to manage this tournament';
  end if;
  delete from public.tournament_registrations where id = p_reg;
end;
$$;

grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_set_registration_status(uuid, text) to authenticated;
grant execute on function public.admin_remove_registration(uuid) to authenticated;

notify pgrst, 'reload schema';
