import { createClient } from "@/lib/supabase/server";
import { getCurrentRole } from "@/lib/roles";
import { getAdminTournaments } from "@/lib/adminGaming";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type AnnouncementScope = "global" | "tournament";
export type DerivedStatus = "draft" | "scheduled" | "active" | "expired";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  image_url: string | null;
  scope: AnnouncementScope;
  tournament_id: string | null;
  status: "draft" | "published";
  publish_at: string | null;
  expire_at: string | null;
  created_at: string;
  updated_at: string | null;
  tournament?: { id: string; name: string } | null;
};

const SELECT =
  "id, title, body, image_url, scope, tournament_id, status, publish_at, expire_at, created_at, updated_at, tournament:tournaments(id, name)";

// Supabase types embedded joins as arrays; flatten `tournament` to an object.
function normalize(rows: any): Announcement[] {
  return ((rows as any[]) ?? []).map((r) => ({
    ...r,
    tournament: Array.isArray(r.tournament) ? (r.tournament[0] ?? null) : r.tournament ?? null,
  })) as Announcement[];
}

// Derived, user-facing status from the stored status + schedule window.
export function derivedStatus(a: Pick<Announcement, "status" | "publish_at" | "expire_at">, now = Date.now()): DerivedStatus {
  if (a.status === "draft") return "draft";
  if (a.expire_at && Date.parse(a.expire_at) <= now) return "expired";
  if (a.publish_at && Date.parse(a.publish_at) > now) return "scheduled";
  return "active";
}

export function isLive(a: Pick<Announcement, "status" | "publish_at" | "expire_at">): boolean {
  return derivedStatus(a) === "active";
}

// ---- PUBLIC DISPLAY (explicit filters — never rely on is_admin RLS here) ----

// Live GLOBAL announcements for the Arena.
export async function getActiveGlobalAnnouncements(limit = 10): Promise<Announcement[]> {
  return liveAnnouncements({ scope: "global", limit });
}

// Live announcements for ONE tournament (Tournament Space).
export async function getTournamentAnnouncements(tournamentId: string, limit = 20): Promise<Announcement[]> {
  return liveAnnouncements({ scope: "tournament", tournamentId, limit });
}

async function liveAnnouncements({ scope, tournamentId, limit }: { scope: AnnouncementScope; tournamentId?: string; limit: number }): Promise<Announcement[]> {
  try {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    let q = supabase
      .from("announcements")
      .select(SELECT)
      .eq("scope", scope)
      .eq("status", "published")
      .or(`publish_at.is.null,publish_at.lte.${nowIso}`)
      .or(`expire_at.is.null,expire_at.gt.${nowIso}`)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (scope === "tournament" && tournamentId) q = q.eq("tournament_id", tournamentId);
    const { data } = await q;
    return normalize(data);
  } catch {
    return [];
  }
}

// ---- ADMIN LIST (role-scoped) ----
export async function getAdminAnnouncements(opts: { scope?: AnnouncementScope; status?: DerivedStatus; q?: string } = {}): Promise<Announcement[]> {
  try {
    const supabase = await createClient();
    const role = await getCurrentRole();

    let query = supabase.from("announcements").select(SELECT).order("created_at", { ascending: false });
    if (opts.scope) query = query.eq("scope", opts.scope);
    if (opts.q) query = query.ilike("title", `%${opts.q}%`);

    // Scoped admins only see announcements for tournaments they manage.
    if (!role.isSuperAdmin) {
      const mine = await getAdminTournaments();
      const ids = mine.map((t) => t.id);
      if (ids.length === 0) return [];
      query = query.eq("scope", "tournament").in("tournament_id", ids);
    }

    const { data } = await query;
    let rows = normalize(data);
    if (opts.status) rows = rows.filter((a) => derivedStatus(a) === opts.status);
    return rows;
  } catch {
    return [];
  }
}

export async function getAnnouncement(id: string): Promise<Announcement | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("announcements").select(SELECT).eq("id", id).maybeSingle();
    return data ? normalize([data])[0] ?? null : null;
  } catch {
    return null;
  }
}
