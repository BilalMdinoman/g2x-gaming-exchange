"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { requireSuperAdmin } from "@/lib/roles";

/* Admin moderation actions for a single player. All permission checks are
 * enforced again in the database (SECURITY DEFINER functions + RLS) so these
 * cannot be abused even if called directly. */

const playerUrl = (id: string, qs = "") => `/admin/players/${id}${qs ? `?${qs}` : ""}`;

// Suspend / unsuspend — blocks selling AND joining tournaments.
export async function setPlayerSuspended(formData: FormData): Promise<void> {
  await requireAdmin();
  const playerId = String(formData.get("player_id") ?? "");
  const suspend = String(formData.get("suspend") ?? "") === "true";
  const reason = String(formData.get("reason") ?? "").trim();
  if (!playerId) redirect("/admin/players");

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_suspended", {
    p_user_id: playerId,
    p_suspended: suspend,
    p_reason: suspend ? reason || "Violation of G2X rules" : null,
  });
  if (error) redirect(playerUrl(playerId, `error=${encodeURIComponent(error.message)}`));
  revalidatePath(playerUrl(playerId));
  redirect(playerUrl(playerId, "ok=1"));
}

// Permanently delete a user (super admin only).
export async function deletePlayer(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const playerId = String(formData.get("player_id") ?? "");
  if (!playerId) redirect("/admin/players");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_delete_user", { p_user: playerId });
  if (error) {
    const msg = /foreign key|violates|constraint/i.test(error.message)
      ? "This user has marketplace transactions and can't be permanently deleted. Suspend them instead."
      : error.message;
    redirect(playerUrl(playerId, `error=${encodeURIComponent(msg)}`));
  }
  redirect("/admin/players?deleted=1");
}

// Ban a player from ONE tournament (blocks re-join).
export async function banRegistration(formData: FormData): Promise<void> {
  await requireAdmin();
  const playerId = String(formData.get("player_id") ?? "");
  const regId = String(formData.get("reg_id") ?? "");
  if (!playerId || !regId) redirect("/admin/players");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_registration_status", { p_reg: regId, p_status: "banned" });
  if (error) redirect(playerUrl(playerId, `error=${encodeURIComponent(error.message)}`));
  revalidatePath(playerUrl(playerId));
  redirect(playerUrl(playerId, "ok=1"));
}

// Reinstate a banned player in ONE tournament.
export async function reinstateRegistration(formData: FormData): Promise<void> {
  await requireAdmin();
  const playerId = String(formData.get("player_id") ?? "");
  const regId = String(formData.get("reg_id") ?? "");
  if (!playerId || !regId) redirect("/admin/players");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_registration_status", { p_reg: regId, p_status: "confirmed" });
  if (error) redirect(playerUrl(playerId, `error=${encodeURIComponent(error.message)}`));
  revalidatePath(playerUrl(playerId));
  redirect(playerUrl(playerId, "ok=1"));
}

// Remove a player's registration entirely from ONE tournament.
export async function removeRegistration(formData: FormData): Promise<void> {
  await requireAdmin();
  const playerId = String(formData.get("player_id") ?? "");
  const regId = String(formData.get("reg_id") ?? "");
  if (!playerId || !regId) redirect("/admin/players");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_remove_registration", { p_reg: regId });
  if (error) redirect(playerUrl(playerId, `error=${encodeURIComponent(error.message)}`));
  revalidatePath(playerUrl(playerId));
  redirect(playerUrl(playerId, "ok=1"));
}
