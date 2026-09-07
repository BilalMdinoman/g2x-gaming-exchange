import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type EventItem = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  starts_at: string | null;
  location: string | null;
  is_online: boolean;
  cta_label: string | null;
  cta_href: string | null;
  tournament_id: string | null;
  is_active: boolean;
  sort_order: number | null;
};

export type Promotion = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_href: string | null;
  is_active: boolean;
  sort_order: number | null;
  starts_at: string | null;
  ends_at: string | null;
};

const EVENT_SELECT = "id, name, description, image_url, starts_at, location, is_online, cta_label, cta_href, tournament_id, is_active, sort_order";
const PROMO_SELECT = "id, title, description, image_url, cta_label, cta_href, is_active, sort_order, starts_at, ends_at";

// ---- EVENTS ----
export async function getActiveEvents(limit = 6): Promise<EventItem[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("events")
      .select(EVENT_SELECT)
      .eq("is_active", true)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("starts_at", { ascending: true, nullsFirst: false })
      .limit(limit);
    return (data as EventItem[]) ?? [];
  } catch {
    return [];
  }
}

export async function getAdminEvents(): Promise<EventItem[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("events")
      .select(EVENT_SELECT)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    return (data as EventItem[]) ?? [];
  } catch {
    return [];
  }
}

export async function getEvent(id: string): Promise<EventItem | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("events").select(EVENT_SELECT).eq("id", id).maybeSingle();
    return (data as EventItem) ?? null;
  } catch {
    return null;
  }
}

// ---- PROMOTIONS ----
export async function getActivePromotions(limit = 6): Promise<Promotion[]> {
  try {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from("promotions")
      .select(PROMO_SELECT)
      .eq("is_active", true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data as Promotion[]) ?? [];
  } catch {
    return [];
  }
}

export async function getAdminPromotions(): Promise<Promotion[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("promotions")
      .select(PROMO_SELECT)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    return (data as Promotion[]) ?? [];
  } catch {
    return [];
  }
}

export async function getPromotion(id: string): Promise<Promotion | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("promotions").select(PROMO_SELECT).eq("id", id).maybeSingle();
    return (data as Promotion) ?? null;
  } catch {
    return null;
  }
}
