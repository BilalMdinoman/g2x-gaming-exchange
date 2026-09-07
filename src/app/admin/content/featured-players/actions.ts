"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/roles";

const list = (qs = "") => `/admin/content/featured-players${qs ? `?${qs}` : ""}`;

export async function addFeaturedPlayer(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const playerId = String(formData.get("player_id") ?? "").trim();
  const achievement = String(formData.get("achievement") ?? "").trim() || null;
  if (!playerId) redirect(list("error=Pick+a+player"));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("featured_players").insert({
    player_id: playerId,
    title: "Featured Player",
    achievement,
    is_active: true,
    created_by: user?.id ?? null,
  });
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function updateFeaturedPlayer(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());
  const orderStr = String(formData.get("sort_order") ?? "").trim();
  const sort_order = orderStr ? parseInt(orderStr, 10) : null;
  const is_active = formData.get("is_active") === "true";

  const supabase = await createClient();
  const { error } = await supabase
    .from("featured_players")
    .update({ sort_order: isNaN(sort_order as number) ? null : sort_order, is_active })
    .eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function removeFeaturedPlayer(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());
  const supabase = await createClient();
  const { error } = await supabase.from("featured_players").delete().eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}
