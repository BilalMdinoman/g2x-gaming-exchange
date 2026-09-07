import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// G2X role model (spec §23):
//   SUPER ADMIN = profiles.role='admin' AND profiles.is_super_admin=true
//   ADMIN       = profiles.role='admin' (operational, scoped by assignment)
//   USER        = everyone else
// Enforced server-side + by Supabase RLS. UI never relies on hiding buttons.

export type G2XRole = "super_admin" | "admin" | "user";

export type CurrentRole = {
  userId: string | null;
  role: G2XRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  displayName: string | null;
};

export async function getCurrentRole(): Promise<CurrentRole> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { userId: null, role: "user", isAdmin: false, isSuperAdmin: false, displayName: null };
  }
  // `is_super_admin` may not exist until migration 0016 runs — select it
  // separately and fall back so the whole app never breaks.
  const { data: base } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user.id)
    .maybeSingle();

  let isSuperAdmin = false;
  const { data: sup } = await supabase
    .from("profiles")
    .select("is_super_admin")
    .eq("id", user.id)
    .maybeSingle();
  isSuperAdmin = sup?.is_super_admin === true;

  const isAdmin = base?.role === "admin";
  return {
    userId: user.id,
    role: isSuperAdmin ? "super_admin" : isAdmin ? "admin" : "user",
    isAdmin,
    isSuperAdmin,
    displayName: base?.display_name ?? null,
  };
}

// Guard a Super-Admin-only page.
export async function requireSuperAdmin() {
  const role = await getCurrentRole();
  if (!role.userId) redirect("/login?redirect=/admin");
  if (!role.isSuperAdmin) redirect("/admin");
  return role;
}

// Can the current user manage a specific tournament (super admin OR assigned)?
export async function canManageTournament(tournamentId: string): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const role = await getCurrentRole();
  if (role.isSuperAdmin) return true;
  const { data } = await supabase
    .from("tournaments")
    .select("assigned_admin_id")
    .eq("id", tournamentId)
    .maybeSingle();
  return data?.assigned_admin_id === user.id;
}
