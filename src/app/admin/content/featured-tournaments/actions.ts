"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/roles";

const list = (qs = "") => `/admin/content/featured-tournaments${qs ? `?${qs}` : ""}`;

export async function setTournamentFeatured(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());
  const featured = formData.get("featured") === "true";
  const orderStr = String(formData.get("featured_order") ?? "").trim();
  const featured_order = orderStr ? parseInt(orderStr, 10) : null;

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournaments")
    .update({ featured, featured_order: isNaN(featured_order as number) ? null : featured_order })
    .eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}
