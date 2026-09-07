"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/roles";

/* eslint-disable @typescript-eslint/no-explicit-any */

const list = (qs = "") => `/admin/content/promotions${qs ? `?${qs}` : ""}`;
const editUrl = (id: string, qs = "") => `/admin/content/promotions/${id}/edit${qs ? `?${qs}` : ""}`;

function ts(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
function intOrNull(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

export async function savePromotion(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) redirect(id ? editUrl(id, "error=Title+is+required") : list("error=Title+is+required"));

  const startsAt = ts(formData.get("starts_at"));
  const endsAt = ts(formData.get("ends_at"));
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    redirect(id ? editUrl(id, "error=End+must+be+after+start") : list("error=End+must+be+after+start"));
  }

  const payload: any = {
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    cta_label: String(formData.get("cta_label") ?? "").trim() || null,
    cta_href: String(formData.get("cta_href") ?? "").trim() || null,
    sort_order: intOrNull(formData.get("sort_order")),
    starts_at: startsAt,
    ends_at: endsAt,
    is_active: formData.get("is_active") === "true",
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let error;
  if (id) {
    ({ error } = await supabase.from("promotions").update(payload).eq("id", id));
  } else {
    payload.created_by = user?.id ?? null;
    ({ error } = await supabase.from("promotions").insert(payload));
  }
  if (error) {
    const msg = /does not exist|schema cache|find the table|column/i.test(error.message) ? "Run migration 0026 first (promotions table missing)." : error.message;
    redirect(id ? editUrl(id, `error=${encodeURIComponent(msg)}`) : list(`error=${encodeURIComponent(msg)}`));
  }
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function deletePromotion(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());
  const supabase = await createClient();
  const { error } = await supabase.from("promotions").delete().eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function togglePromotionActive(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) redirect(list());
  const supabase = await createClient();
  const { error } = await supabase.from("promotions").update({ is_active: active }).eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}
