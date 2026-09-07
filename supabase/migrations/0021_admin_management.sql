-- =====================================================================
-- G2X — Migration 0021: ADMIN MANAGEMENT (spec §22/§23)
-- Lets a SUPER ADMIN promote a user to admin, grant/remove super-admin,
-- or revoke admin — from the /admin/admins page. A plain profiles UPDATE
-- can't do this (RLS only allows updating your own row), so this runs as a
-- SECURITY DEFINER function that verifies the caller is a super admin.
--
-- Additive + idempotent. Depends on 0016 (is_super_admin, is_super_admin col).
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run
-- =====================================================================

create or replace function public.set_user_admin(
  p_target uuid, p_make_admin boolean, p_make_super boolean
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a super admin can manage admins';
  end if;
  if p_target = auth.uid() then
    raise exception 'You cannot change your own admin status';
  end if;
  update public.profiles set
    role = case when p_make_admin then 'admin' else 'user' end,
    is_super_admin = case when p_make_admin then coalesce(p_make_super, false) else false end
  where id = p_target;
  if not found then raise exception 'User not found'; end if;
end; $$;

-- =====================================================================
-- DONE — super admins can now manage the admin team from the app.
-- =====================================================================
