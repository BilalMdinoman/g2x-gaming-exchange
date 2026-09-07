"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/roles";

/* eslint-disable @typescript-eslint/no-explicit-any */

const list = (qs = "") => `/admin/content/events${qs ? `?${qs}` : ""}`;
const editUrl = (id: string, qs = "") => `/admin/content/events/${id}/edit${qs ? `?${qs}` : ""}`;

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

export async function saveEvent(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(id ? editUrl(id, "error=Name+is+required") : list("error=Name+is+required"));

  const payload: any = {
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    starts_at: ts(formData.get("starts_at")),
    location: String(formData.get("location") ?? "").trim() || null,
    is_online: String(formData.get("is_online") ?? "true") === "true",
    cta_label: String(formData.get("cta_label") ?? "").trim() || null,
    cta_href: String(formData.get("cta_href") ?? "").trim() || null,
    tournament_id: String(formData.get("tournament_id") ?? "").trim() || null,
    sort_order: intOrNull(formData.get("sort_order")),
    is_active: formData.get("is_active") === "true",
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let error;
  if (id) {
    ({ error } = await supabase.from("events").update(payload).eq("id", id));
  } else {
    payload.created_by = user?.id ?? null;
    ({ error } = await supabase.from("events").insert(payload));
  }
  if (error) {
    const msg = /does not exist|schema cache|find the table|column/i.test(error.message) ? "Run migration 0026 first (events table missing)." : error.message;
    redirect(id ? editUrl(id, `error=${encodeURIComponent(msg)}`) : list(`error=${encodeURIComponent(msg)}`));
  }
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function deleteEvent(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function toggleEventActive(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) redirect(list());
  const supabase = await createClient();
  const { error } = await supabase.from("events").update({ is_active: active }).eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/arena");
  redirect(list("ok=1"));
}
