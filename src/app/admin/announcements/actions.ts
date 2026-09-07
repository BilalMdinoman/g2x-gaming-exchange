"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";

/* eslint-disable @typescript-eslint/no-explicit-any */

const list = (qs = "") => `/admin/announcements${qs ? `?${qs}` : ""}`;
const editUrl = (id: string, qs = "") => `/admin/announcements/${id}/edit${qs ? `?${qs}` : ""}`;

function tsOrNull(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

// Create OR update an announcement. The submit button sets `status`
// (draft | published). A future publish_at makes it "scheduled" automatically.
export async function saveAnnouncement(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const imageUrl = String(formData.get("image_url") ?? "").trim() || null;
  const scope = String(formData.get("scope") ?? "global") === "tournament" ? "tournament" : "global";
  const tournamentId = String(formData.get("tournament_id") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "draft") === "published" ? "published" : "draft";
  const publishAt = tsOrNull(formData.get("publish_at"));
  const expireAt = tsOrNull(formData.get("expire_at"));

  const bounce = (msg: string) => redirect(id ? editUrl(id, `error=${encodeURIComponent(msg)}`) : list(`error=${encodeURIComponent(msg)}`));

  if (!title || !body) bounce("Title and message are required.");
  if (scope === "tournament" && !tournamentId) bounce("Pick the tournament this announcement belongs to.");
  if (publishAt && expireAt && Date.parse(expireAt) <= Date.parse(publishAt)) bounce("Expiry must be after the publish time.");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const payload: any = {
    title,
    body,
    image_url: imageUrl,
    scope,
    tournament_id: scope === "tournament" ? tournamentId : null,
    status,
    publish_at: publishAt,
    expire_at: expireAt,
  };

  let error;
  if (id) {
    ({ error } = await supabase.from("announcements").update(payload).eq("id", id));
  } else {
    payload.created_by = user?.id ?? null;
    ({ error } = await supabase.from("announcements").insert(payload));
  }

  if (error) {
    const msg = /does not exist|schema cache|find the table|column/i.test(error.message)
      ? "Run migration 0025 first (announcements v2 columns missing)."
      : error.message;
    bounce(msg);
  }

  revalidatePath(list());
  revalidatePath("/announcements");
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

// Quick publish / unpublish from the list.
export async function setAnnouncementStatus(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") === "published" ? "published" : "draft";
  if (!id) redirect(list());

  const supabase = await createClient();
  const { error } = await supabase.from("announcements").update({ status }).eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/announcements");
  revalidatePath("/arena");
  redirect(list("ok=1"));
}

export async function deleteAnnouncement(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect(list());

  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) redirect(list(`error=${encodeURIComponent(error.message)}`));
  revalidatePath(list());
  revalidatePath("/announcements");
  revalidatePath("/arena");
  redirect(list("ok=1"));
}
