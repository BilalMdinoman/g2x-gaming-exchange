"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentRole, canManageTournament } from "@/lib/roles";

/* eslint-disable @typescript-eslint/no-explicit-any */

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function num(v: FormDataEntryValue | null): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function ts(v: FormDataEntryValue | null): string | null {
  if (!v) return null;
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

async function requireSuper() {
  const role = await getCurrentRole();
  if (!role.userId) redirect("/login?redirect=/admin/tournaments");
  if (!role.isSuperAdmin) redirect("/admin");
  return role;
}

async function requireManage(tournamentId: string) {
  if (!(await canManageTournament(tournamentId))) redirect("/admin");
}

// =====================================================================
// Create Tournament engine (spec: dynamic, multi-game, draft/preview/publish)
// One shared payload builder + a resilient writer that tolerates the DB
// whether or not the newer columns (settings/location/prizes) exist yet.
// =====================================================================

function ordinal(n: number): string {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

// Collect game/format-specific match settings (settings_* inputs) + chat flag
// into the settings jsonb. Toggle "on" → true; numeric strings → numbers.
function collectSettings(formData: FormData): Record<string, any> {
  const s: Record<string, any> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("settings_")) continue;
    const key = k.slice("settings_".length);
    const val = String(v);
    if (val === "on") s[key] = true;
    else if (/^-?\d+$/.test(val)) s[key] = Number(val);
    else s[key] = val;
  }
  s.chat_enabled = formData.get("chat_enabled") === "on";
  return s;
}

// Structured prize distribution rows → [{ position, amount, label }].
function collectPrizes(formData: FormData): { position: number; amount: number; label: string }[] {
  const rows: { position: number; amount: number; label: string }[] = [];
  for (let pos = 1; pos <= 3; pos++) {
    const amount = num(formData.get(`prize_pos_${pos}_amount`));
    if (amount != null && amount > 0) {
      const label = String(formData.get(`prize_pos_${pos}_label`) ?? "").trim();
      rows.push({ position: pos, amount, label: label || `${ordinal(pos)} place` });
    }
  }
  return rows;
}

// Build the full tournaments row payload from the form (no id / status).
function buildPayload(formData: FormData): Record<string, any> {
  const format = String(formData.get("format") ?? "league");
  const regType = String(formData.get("registration_type") ?? "free");
  const fee = regType === "paid" ? num(formData.get("registration_fee")) ?? 0 : 0;
  const locationType = String(formData.get("location_type") ?? "online");

  return {
    name: String(formData.get("name") ?? "").trim(),
    game_slug: String(formData.get("game_slug") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    poster_url: String(formData.get("poster_url") ?? "") || null,
    banner_url: String(formData.get("banner_url") ?? "") || null,
    format,
    type: format, // keep the legacy `type` column in sync with format
    max_players: num(formData.get("max_players")) ?? 32,
    min_players: num(formData.get("min_players")) ?? 2,
    allow_simultaneous: String(formData.get("allow_simultaneous") ?? "no") === "yes",
    // Location
    location_type: locationType,
    region: String(formData.get("region") ?? "") || null,
    server_region: String(formData.get("server_region") ?? "") || null,
    country: String(formData.get("country") ?? "") || null,
    state: String(formData.get("state") ?? "") || null,
    city: String(formData.get("city") ?? "") || null,
    venue: String(formData.get("venue") ?? "") || null,
    // Schedule (server-side timestamps)
    registration_opens_at: ts(formData.get("registration_opens_at")),
    registration_closes_at: ts(formData.get("registration_closes_at")),
    starts_at: ts(formData.get("starts_at")),
    ends_at: ts(formData.get("ends_at")),
    // Entry & prizes
    registration_fee: fee,
    prize_type: String(formData.get("prize_type") ?? "cash"),
    prize_pool: num(formData.get("prize_pool")),
    prizes: collectPrizes(formData),
    prize_description: String(formData.get("prize_description") ?? "") || null,
    // Rules
    rules: String(formData.get("rules") ?? "") || null,
    eligibility: String(formData.get("eligibility") ?? "") || null,
    contact_info: String(formData.get("contact_info") ?? "") || null,
    // Format-specific + features
    settings: collectSettings(formData),
    // Publishing
    visibility: String(formData.get("visibility") ?? "public"),
    featured: formData.get("featured") === "on",
    assigned_admin_id: String(formData.get("assigned_admin_id") ?? "") || null,
  };
}

// PostgREST names the offending column when it's missing (PGRST204 / 42703).
function missingColumn(msg: string): string | null {
  let m = msg.match(/find the '([^']+)' column/i);
  if (m) return m[1];
  m = msg.match(/column "?([a-z0-9_.]+)"? does not exist/i);
  if (m) return (m[1].split(".").pop() ?? null);
  return null;
}

// Insert/update a tournament, stripping columns the DB doesn't have yet
// (e.g. settings/prizes/location before 0022/0020 run) so core save always
// works, and retrying a slug clash without the slug.
async function writeTournament(
  supabase: any,
  payload: Record<string, any>,
  id?: string
): Promise<{ id: string; slug: string | null } | { error: string }> {
  const p: Record<string, any> = { ...payload };
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = id
      ? await supabase.from("tournaments").update(p).eq("id", id).select("id, slug").maybeSingle()
      : await supabase.from("tournaments").insert(p).select("id, slug").maybeSingle();
    if (!res.error && res.data) return res.data as { id: string; slug: string | null };
    const msg = String(res.error?.message ?? "");
    const col = missingColumn(msg);
    if (col && col in p) {
      delete p[col];
      continue;
    }
    if (msg.toLowerCase().includes("slug") && p.slug) {
      p.slug = null;
      continue;
    }
    return { error: msg || "Could not save tournament" };
  }
  return { error: "Could not save tournament" };
}

function editUrl(id: string | null, extra: string): string {
  return id ? `/admin/tournaments/${id}?tab=settings&${extra}` : `/admin/tournaments/new?${extra}`;
}

async function authorize(id: string | null) {
  const role = await getCurrentRole();
  if (!role.userId) redirect("/login?redirect=/admin/tournaments");
  if (!id) {
    if (!role.isSuperAdmin) redirect("/admin"); // only super admins create
  } else if (!(await canManageTournament(id))) {
    redirect("/admin");
  }
  return role;
}

// Persist form → row. New tournaments start as DRAFT; existing ones keep
// their current status (editing a live tournament must not unpublish it).
async function persist(
  formData: FormData
): Promise<{ id: string; slug: string | null } | { error: string; id: string | null }> {
  const id = String(formData.get("id") ?? "") || null;
  const role = await authorize(id);
  const supabase = await createClient();

  const payload = buildPayload(formData);
  if (!payload.name) return { error: "Tournament name is required.", id };
  payload.slug = payload.slug ?? (slugify(payload.name) || null);
  if (!payload.assigned_admin_id) payload.assigned_admin_id = role.userId;
  if (!id) {
    payload.status = "DRAFT";
    payload.created_by = role.userId;
  }

  const res = await writeTournament(supabase, payload, id ?? undefined);
  if ("error" in res) return { error: res.error, id };
  return res;
}

function revalidateTournament() {
  revalidatePath("/admin/tournaments");
  revalidatePath("/arena");
  revalidatePath("/");
}

// ---- Save Draft / Save Changes (spec §16) ----------------------------
export async function saveTournament(formData: FormData): Promise<void> {
  const res = await persist(formData);
  if ("error" in res) redirect(editUrl(res.id, `error=${encodeURIComponent(res.error)}`));
  revalidateTournament();
  redirect(`/admin/tournaments/${res.id}?tab=settings&ok=1`);
}

// ---- Preview: persist, then open the REAL public page in preview mode --
export async function previewTournament(formData: FormData): Promise<void> {
  const res = await persist(formData);
  if ("error" in res) redirect(editUrl(res.id, `error=${encodeURIComponent(res.error)}`));
  revalidateTournament();
  redirect(`/arena/${res.slug ?? res.id}?preview=1`);
}

// ---- Publish (spec §17): validate, then go public ---------------------
function validatePublish(p: Record<string, any>): string | null {
  if (!p.name) return "Tournament name is required.";
  if (!p.game_slug) return "Choose a game.";
  if (!p.format) return "Choose a tournament format.";
  if (!p.max_players || p.max_players < 2) return "Maximum participants must be at least 2.";
  if (p.min_players && p.max_players && p.min_players > p.max_players)
    return "Minimum participants cannot exceed maximum.";
  if (!p.starts_at) return "Set when the tournament starts.";
  if (!p.registration_opens_at || !p.registration_closes_at) return "Set the registration open and close times.";
  // Date sanity — stops a tournament being published that is silently closed on
  // arrival (the cause of "registration open but failed to join").
  {
    const opens = Date.parse(p.registration_opens_at);
    const closes = Date.parse(p.registration_closes_at);
    const starts = Date.parse(p.starts_at);
    if (isNaN(opens) || isNaN(closes) || isNaN(starts))
      return "Registration and start times must be valid dates.";
    if (closes <= opens) return "Registration must close after it opens.";
    if (starts < closes) return "The tournament must start after registration closes.";
    if (closes <= Date.now())
      return "Registration close time is in the past. Pick a future time so players can still join.";
  }
  if (!p.poster_url && !p.banner_url) return "Upload a poster or banner image.";
  if (!p.rules) return "Add the tournament rules.";
  if (p.prize_type === "cash") {
    const hasPool = p.prize_pool && p.prize_pool > 0;
    const hasRows = Array.isArray(p.prizes) && p.prizes.length > 0;
    if (!hasPool && !hasRows) return "Add a prize pool or prize distribution for a cash prize.";
  }
  return null;
}

function publishStatus(p: Record<string, any>, now = Date.now()): string {
  const opens = p.registration_opens_at ? Date.parse(p.registration_opens_at) : null;
  const closes = p.registration_closes_at ? Date.parse(p.registration_closes_at) : null;
  const starts = p.starts_at ? Date.parse(p.starts_at) : null;
  if (starts && now >= starts) return "LIVE";
  if (opens && now < opens) return "UPCOMING";
  if (closes && now >= closes) return "REGISTRATION_CLOSED";
  return "REGISTRATION_OPEN";
}

export async function publishTournament(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "") || null;
  const role = await authorize(id);
  const supabase = await createClient();

  const payload = buildPayload(formData);
  // Paid tournaments need an entry fee.
  if (String(formData.get("registration_type") ?? "free") === "paid" && !(payload.registration_fee > 0)) {
    redirect(editUrl(id, `error=${encodeURIComponent("Set an entry fee for a paid tournament.")}`));
  }
  const error = validatePublish(payload);
  if (error) redirect(editUrl(id, `error=${encodeURIComponent(error)}`));

  payload.slug = payload.slug ?? (slugify(payload.name) || null);
  if (!payload.assigned_admin_id) payload.assigned_admin_id = role.userId;
  payload.status = publishStatus(payload);
  if (!id) payload.created_by = role.userId;

  const res = await writeTournament(supabase, payload, id ?? undefined);
  if ("error" in res) redirect(editUrl(id, `error=${encodeURIComponent(res.error)}`));
  revalidateTournament();
  redirect(`/admin/tournaments/${(res as any).id}?published=1`);
}

// ---- Backward-compatible aliases (older callers) ---------------------
export async function createTournament(formData: FormData): Promise<void> {
  return saveTournament(formData);
}
export async function updateTournament(formData: FormData): Promise<void> {
  return saveTournament(formData);
}

// ---- Assign an admin (Super Admin, spec §22) -------------------------
export async function assignAdmin(formData: FormData): Promise<void> {
  await requireSuper();
  const id = String(formData.get("id") ?? "");
  const adminId = String(formData.get("assigned_admin_id") ?? "") || null;
  const supabase = await createClient();
  await supabase.from("tournaments").update({ assigned_admin_id: adminId }).eq("id", id);
  revalidatePath(`/admin/tournaments/${id}`);
  redirect(`/admin/tournaments/${id}?tab=settings&ok=1`);
}

// ---- Registrations: confirm / reject (spec §14, §15) -----------------
export async function confirmRegistration(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const regId = String(formData.get("reg_id") ?? "");
  const fee = num(formData.get("registration_fee")) ?? 0;
  const role = await getCurrentRole();
  const supabase = await createClient();
  const { data: reg } = await supabase.from("tournament_registrations").select("player_id").eq("id", regId).maybeSingle();
  await supabase
    .from("tournament_registrations")
    .update({
      status: "confirmed",
      payment_status: fee > 0 ? "confirmed" : "none",
      amount_paid: fee,
      reviewed_by: role.userId,
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", regId);

  // Notify the player via the existing G2X notification system (spec §9/§25).
  try {
    const { data: tour } = await supabase.from("tournaments").select("slug, name").eq("id", tournamentId).maybeSingle();
    const playerId = (reg as any)?.player_id as string | undefined;
    if (playerId) {
      await supabase.rpc("notify_user", {
        p_user: playerId,
        p_type: "gaming",
        p_title: "Registration approved 🎉",
        p_body: `You're confirmed for ${(tour as any)?.name ?? "the tournament"}. You can now enter the tournament workspace.`,
        p_link: `/arena/${(tour as any)?.slug ?? tournamentId}/hub`,
      });
    }
  } catch { /* notification is best-effort — never block approval */ }

  revalidatePath(`/admin/tournaments/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=registrations&ok=1`);
}

export async function rejectRegistration(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const regId = String(formData.get("reg_id") ?? "");
  const role = await getCurrentRole();
  const supabase = await createClient();
  const { data: reg } = await supabase.from("tournament_registrations").select("player_id").eq("id", regId).maybeSingle();
  await supabase
    .from("tournament_registrations")
    .update({ status: "rejected", payment_status: "rejected", reviewed_by: role.userId })
    .eq("id", regId);

  try {
    const { data: tour } = await supabase.from("tournaments").select("slug, name").eq("id", tournamentId).maybeSingle();
    const playerId = (reg as any)?.player_id as string | undefined;
    if (playerId) {
      await supabase.rpc("notify_user", {
        p_user: playerId,
        p_type: "gaming",
        p_title: "Registration not approved",
        p_body: `Your registration for ${(tour as any)?.name ?? "the tournament"} wasn't approved. Contact support if you think this is a mistake.`,
        p_link: `/arena/${(tour as any)?.slug ?? tournamentId}`,
      });
    }
  } catch { /* best-effort */ }

  revalidatePath(`/admin/tournaments/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=registrations&ok=1`);
}

// ---- Fixtures: round-robin generator (spec §11) ----------------------
export async function generateFixtures(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const supabase = await createClient();

  // Never regenerate over existing fixtures.
  const { count } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("tournament_id", tournamentId);
  if ((count ?? 0) > 0) {
    redirect(`/admin/tournaments/${tournamentId}?tab=fixtures&error=Fixtures+already+exist`);
  }

  const { data: regs } = await supabase
    .from("tournament_registrations")
    .select("player_id")
    .eq("tournament_id", tournamentId)
    .eq("status", "confirmed");
  const players: (string | null)[] = (regs ?? []).map((r: any) => r.player_id);
  if (players.length < 2) {
    redirect(`/admin/tournaments/${tournamentId}?tab=fixtures&error=Need+at+least+2+confirmed+players`);
  }

  // Circle method round-robin.
  if (players.length % 2 === 1) players.push(null); // bye
  const n = players.length;
  const half = n / 2;
  let list = players.slice();
  const rows: any[] = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home && away) {
        rows.push({ tournament_id: tournamentId, round: r + 1, home_id: home, away_id: away, status: "scheduled" });
      }
    }
    const fixed = list[0];
    const rest = list.slice(1);
    rest.unshift(rest.pop()!);
    list = [fixed, ...rest];
  }

  await supabase.from("matches").insert(rows);
  revalidatePath(`/admin/tournaments/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=fixtures&ok=1`);
}

// ---- Record a match result (spec §12) --------------------------------
export async function recordResult(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const matchId = String(formData.get("match_id") ?? "");
  const homeScore = num(formData.get("home_score"));
  const awayScore = num(formData.get("away_score"));
  const role = await getCurrentRole();
  const supabase = await createClient();

  if (homeScore == null || awayScore == null) {
    redirect(`/admin/tournaments/${tournamentId}?tab=fixtures&error=Enter+both+scores`);
  }

  const { data: match } = await supabase.from("matches").select("home_id, away_id").eq("id", matchId).maybeSingle();
  let winner: string | null = null;
  if (match) {
    if (homeScore! > awayScore!) winner = (match as any).home_id;
    else if (awayScore! > homeScore!) winner = (match as any).away_id;
  }

  await supabase
    .from("matches")
    .update({
      home_score: homeScore,
      away_score: awayScore,
      status: "completed",
      winner_id: winner,
      recorded_by: role.userId,
    })
    .eq("id", matchId);
  revalidatePath(`/admin/tournaments/${tournamentId}`);
  revalidatePath(`/arena/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=fixtures&ok=1`);
}

// ---- Finance ledger (spec §27, §28) ----------------------------------
export async function addLedgerEntry(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const role = await getCurrentRole();
  const supabase = await createClient();
  await supabase.from("tournament_ledger").insert({
    tournament_id: tournamentId,
    direction: String(formData.get("direction") ?? "expense"),
    category: String(formData.get("category") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    amount: num(formData.get("amount")) ?? 0,
    created_by: role.userId,
  });
  revalidatePath(`/admin/tournaments/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=finance&ok=1`);
}

export async function deleteLedgerEntry(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  await requireManage(tournamentId);
  const supabase = await createClient();
  await supabase.from("tournament_ledger").delete().eq("id", String(formData.get("entry_id") ?? ""));
  revalidatePath(`/admin/tournaments/${tournamentId}`);
  redirect(`/admin/tournaments/${tournamentId}?tab=finance&ok=1`);
}

// ---- Delete a tournament (Super Admin only) --------------------------
// RLS policy "tournaments super delete" gates this to super admins; child
// rows (registrations, matches, ledger, chat, prize claims) cascade away.
export async function deleteTournament(formData: FormData): Promise<void> {
  await requireSuper();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/tournaments");
  const supabase = await createClient();
  const { error } = await supabase.from("tournaments").delete().eq("id", id);
  if (error) {
    redirect(`/admin/tournaments/${id}?tab=settings&error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/tournaments");
  revalidatePath("/arena");
  revalidatePath("/");
  redirect("/admin/tournaments?deleted=1");
}

// ---- Homepage management (Super Admin, spec §3) ----------------------
export async function updateHomepage(formData: FormData): Promise<void> {
  await requireSuper();
  const supabase = await createClient();
  const patch: any = {
    id: 1,
    banner_title: String(formData.get("banner_title") ?? "") || null,
    banner_description: String(formData.get("banner_description") ?? "") || null,
    banner_image_url: String(formData.get("banner_image_url") ?? "") || null,
    banner_cta_label: String(formData.get("banner_cta_label") ?? "") || null,
    banner_cta_href: String(formData.get("banner_cta_href") ?? "") || null,
    featured_tournament_id: String(formData.get("featured_tournament_id") ?? "") || null,
    show_tournaments: formData.get("show_tournaments") === "on",
    show_live: formData.get("show_live") === "on",
    show_players: formData.get("show_players") === "on",
    show_marketplace: formData.get("show_marketplace") === "on",
    show_winners: formData.get("show_winners") === "on",
    show_community: formData.get("show_community") === "on",
    updated_at: new Date().toISOString(),
  };
  await supabase.from("homepage_settings").upsert(patch, { onConflict: "id" });
  revalidatePath("/");
  revalidatePath("/admin/homepage");
  redirect("/admin/homepage?ok=1");
}

// ---- Featured player (Super Admin, spec §21) -------------------------
export async function setFeaturedPlayer(formData: FormData): Promise<void> {
  const role = await requireSuper();
  const supabase = await createClient();
  const playerId = String(formData.get("player_id") ?? "").trim();
  if (!playerId) redirect("/admin/featured-player?error=Player+is+required");

  const days = num(formData.get("days")) ?? 30;
  const featuredUntil = new Date(Date.now() + days * 86_400_000).toISOString();

  // Deactivate current, then add the new one.
  await supabase.from("featured_players").update({ is_active: false }).eq("is_active", true);
  await supabase.from("featured_players").insert({
    player_id: playerId,
    title: String(formData.get("title") ?? "") || "Featured Player",
    game_slug: String(formData.get("game_slug") ?? "") || null,
    achievement: String(formData.get("achievement") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    image_url: String(formData.get("image_url") ?? "") || null,
    featured_until: featuredUntil,
    is_active: true,
    created_by: role.userId,
  });
  revalidatePath("/");
  revalidatePath("/admin/featured-player");
  redirect("/admin/featured-player?ok=1");
}
