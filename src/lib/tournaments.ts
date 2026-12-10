import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

// =====================================================================
// G2X Gaming — tournament data layer.
// Every function is defensive: if migration 0016 hasn't run yet (tables
// missing) it returns safe empty defaults so no page ever crashes. This
// mirrors the marketplace's withPresenceFallback resilience pattern.
// =====================================================================

export type TournamentRow = {
  id: string;
  slug: string | null;
  name: string;
  game_slug: string | null;
  description: string | null;
  poster_url: string | null;
  banner_url: string | null;
  region: string | null;
  country: string | null;
  state: string | null;
  type: string;
  format: string;
  max_players: number;
  min_players: number;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  starts_at: string | null;
  ends_at: string | null;
  registration_fee: number;
  prize_pool: number | null;
  prize_type: string | null;
  prize_description: string | null;
  rules: string | null;
  eligibility: string | null;
  contact_info: string | null;
  assigned_admin_id: string | null;
  visibility: string;
  status: string;
  points_win: number;
  points_draw: number;
  points_loss: number;
  tiebreakers: unknown;
  parent_tournament_id: string | null;
  featured: boolean;
  allow_simultaneous: boolean;
  created_at: string;
  // Added by 0022 (optional so the app still runs before the migration).
  settings?: Record<string, unknown> | null;
  location_type?: string | null;
  city?: string | null;
  venue?: string | null;
  server_region?: string | null;
  // Structured prize distribution [{ position, amount, label }] (0020/0022).
  prizes?: { position: number; amount: number; label?: string }[] | null;
};

// A game in the platform registry (public.games) — the source of truth for
// the Create Tournament game picker (no hardcoded game lists in the UI).
export type GameOption = {
  slug: string;
  name: string;
  blurb: string | null;
  is_active: boolean;
  sort_order: number;
};

export type StandingRow = {
  player_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points: number;
};

export type MatchRow = {
  id: string;
  tournament_id: string;
  round: number;
  stage: string | null;
  home_id: string | null;
  away_id: string | null;
  home_score: number | null;
  away_score: number | null;
  scheduled_at: string | null;
  status: string;
  winner_id: string | null;
  evidence_url: string | null;
  home?: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
  away?: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

const TOURNAMENT_FIELDS =
  "id, slug, name, game_slug, description, poster_url, banner_url, region, country, state, type, format, max_players, min_players, registration_opens_at, registration_closes_at, starts_at, ends_at, registration_fee, prize_pool, prize_type, prize_description, rules, eligibility, contact_info, assigned_admin_id, visibility, status, points_win, points_draw, points_loss, tiebreakers, parent_tournament_id, featured, allow_simultaneous, created_at";

// ---- Effective status derived from dates (server truth, spec §16/§32) ----
export type EffectiveStatus =
  | "UPCOMING"
  | "REGISTRATION_OPEN"
  | "REGISTRATION_CLOSING_SOON"
  | "REGISTRATION_CLOSED"
  | "LIVE"
  | "COMPLETED"
  | "CANCELLED";

export function effectiveStatus(t: TournamentRow, now = Date.now()): EffectiveStatus {
  if (t.status === "CANCELLED") return "CANCELLED";
  if (t.status === "COMPLETED") return "COMPLETED";
  if (t.status === "LIVE") return "LIVE";
  const opens = t.registration_opens_at ? Date.parse(t.registration_opens_at) : null;
  const closes = t.registration_closes_at ? Date.parse(t.registration_closes_at) : null;
  const starts = t.starts_at ? Date.parse(t.starts_at) : null;
  if (starts && now >= starts) return "LIVE";
  if (closes && now >= closes) return "REGISTRATION_CLOSED";
  if (opens && now < opens) return "UPCOMING";
  if (closes && now < closes) {
    const soon = closes - now < 1000 * 60 * 60 * 24; // < 24h
    return soon ? "REGISTRATION_CLOSING_SOON" : "REGISTRATION_OPEN";
  }
  return t.status === "REGISTRATION_OPEN" ? "REGISTRATION_OPEN" : "UPCOMING";
}

export const STATUS_LABEL: Record<EffectiveStatus, string> = {
  UPCOMING: "Upcoming",
  REGISTRATION_OPEN: "Registration Open",
  REGISTRATION_CLOSING_SOON: "Closing Soon",
  REGISTRATION_CLOSED: "Registration Closed",
  LIVE: "Live",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

// ---------------------------------------------------------------------
async function safeSelect<T>(run: () => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await run();
    if (error) return [];
    return (data as T[]) ?? [];
  } catch {
    return [];
  }
}

// ---- Public tournament queries --------------------------------------
export async function getTournaments(
  opts: { status?: string[]; game?: string; featured?: boolean; limit?: number } = {}
): Promise<TournamentRow[]> {
  const supabase = await createClient();
  return safeSelect<TournamentRow>(() => {
    let q = supabase
      .from("tournaments")
      .select(TOURNAMENT_FIELDS)
      .eq("visibility", "public")
      .neq("status", "DRAFT")
      .order("starts_at", { ascending: true, nullsFirst: false });
    if (opts.status?.length) q = q.in("status", opts.status);
    if (opts.game && opts.game !== "all") q = q.eq("game_slug", opts.game);
    if (opts.featured) q = q.eq("featured", true);
    if (opts.limit) q = q.limit(opts.limit);
    return q as unknown as PromiseLike<{ data: TournamentRow[] | null; error: unknown }>;
  });
}

export async function getTournamentById(idOrSlug: string): Promise<TournamentRow | null> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("tournaments")
      .select(TOURNAMENT_FIELDS)
      .or(`id.eq.${idOrSlug},slug.eq.${idOrSlug}`)
      .maybeSingle();
    return (data as TournamentRow) ?? null;
  } catch {
    return null;
  }
}

// Manager/admin-visible fetch used for Preview (spec §15) and form defaults.
// Uses select("*") so it (a) tolerates the DB whether or not 0022 has run
// and (b) returns the extra settings/location/prizes columns when present.
// RLS "tournaments manager read" returns DRAFT/private rows to managers, so
// callers MUST still verify canManageTournament(id) before trusting access.
export async function getTournamentForPreview(idOrSlug: string): Promise<TournamentRow | null> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("tournaments")
      .select("*")
      .or(`id.eq.${idOrSlug},slug.eq.${idOrSlug}`)
      .maybeSingle();
    return (data as TournamentRow) ?? null;
  } catch {
    return null;
  }
}

// Active games from the platform registry (public.games), ordered for the
// picker. Falls back to an empty list if the table/migration is absent.
export async function getActiveGames(): Promise<GameOption[]> {
  const supabase = await createClient();
  return safeSelect<GameOption>(
    () =>
      supabase
        .from("games")
        .select("slug, name, blurb, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }) as unknown as PromiseLike<{
        data: GameOption[] | null;
        error: unknown;
      }>
  );
}

export async function getStandings(tournamentId: string): Promise<StandingRow[]> {
  const supabase = await createClient();
  try {
    const { data, error } = await supabase.rpc("tournament_standings", { tid: tournamentId });
    if (error) return [];
    return (data as StandingRow[]) ?? [];
  } catch {
    return [];
  }
}

export async function getMatches(tournamentId: string): Promise<MatchRow[]> {
  const supabase = await createClient();
  const rows = await safeSelect<MatchRow>(
    () =>
      supabase
        .from("matches")
        .select(
          "id, tournament_id, round, stage, home_id, away_id, home_score, away_score, scheduled_at, status, winner_id, evidence_url, home:profiles!matches_home_id_fkey(display_name, username, avatar_url), away:profiles!matches_away_id_fkey(display_name, username, avatar_url)"
        )
        .eq("tournament_id", tournamentId)
        .order("round", { ascending: true })
        .order("scheduled_at", { ascending: true, nullsFirst: false }) as unknown as PromiseLike<{
        data: MatchRow[] | null;
        error: unknown;
      }>
  );
  return rows;
}

// Recent form (last 5 completed results, oldest→newest) per player — the
// signature Premier-League "Form" column. Computed from real results.
export type FormResult = "W" | "D" | "L";
export function computeForm(matches: MatchRow[]): Record<string, FormResult[]> {
  const acc: Record<string, { date: number; r: FormResult }[]> = {};
  for (const m of matches) {
    if (m.status !== "completed" || m.home_score == null || m.away_score == null) continue;
    const date = m.scheduled_at ? Date.parse(m.scheduled_at) : 0;
    if (m.home_id) {
      const r: FormResult = m.home_score > m.away_score ? "W" : m.home_score < m.away_score ? "L" : "D";
      (acc[m.home_id] ??= []).push({ date, r });
    }
    if (m.away_id) {
      const r: FormResult = m.away_score > m.home_score ? "W" : m.away_score < m.home_score ? "L" : "D";
      (acc[m.away_id] ??= []).push({ date, r });
    }
  }
  const out: Record<string, FormResult[]> = {};
  for (const [pid, arr] of Object.entries(acc)) {
    arr.sort((a, b) => a.date - b.date);
    out[pid] = arr.slice(-5).map((x) => x.r);
  }
  return out;
}

export async function getRegistrationCount(tournamentId: string): Promise<number> {
  const supabase = await createClient();
  let direct = 0;
  try {
    const { count } = await supabase
      .from("tournament_registrations")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", tournamentId)
      .eq("status", "confirmed");
    direct = count ?? 0;
  } catch {
    direct = 0;
  }
  // Logged-out / non-participant visitors can't read registrations under RLS,
  // so the direct count is 0 for them. Fall back to the public roster RPC
  // (SECURITY DEFINER) so the confirmed player count is visible to everyone.
  if (direct > 0) return direct;
  try {
    const { data } = await supabase.rpc("tournament_players", { tid: tournamentId });
    return Array.isArray(data) ? data.length : 0;
  } catch {
    return 0;
  }
}

// Current user's registration for a tournament (if any).
export async function getMyRegistration(tournamentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  try {
    const { data } = await supabase
      .from("tournament_registrations")
      .select("*")
      .eq("tournament_id", tournamentId)
      .eq("player_id", user.id)
      .maybeSingle();
    return data ?? null;
  } catch {
    return null;
  }
}

// ---- Current user's own gaming activity (spec §26) ------------------
export type MyTournamentRow = {
  reg_status: string;
  payment_status: string;
  tournament: { id: string; slug: string | null; name: string; game_slug: string | null; status: string } | null;
};

/** Hub URL for the player's best active confirmed tournament (for nav). */
export async function getMyActiveTournamentHubPath(): Promise<string | null> {
  const rows = await getMyTournaments();
  const confirmed = rows.filter((r) => r.reg_status === "confirmed" && r.tournament);
  if (!confirmed.length) return null;

  const priority = (status: string) => {
    const s = status.toUpperCase();
    if (s === "LIVE" || s === "ONGOING") return 0;
    if (s === "REGISTRATION_OPEN" || s === "REGISTRATION_CLOSING_SOON") return 1;
    if (s === "UPCOMING") return 2;
    return 3;
  };

  confirmed.sort(
    (a, b) => priority(a.tournament!.status) - priority(b.tournament!.status)
  );
  const t = confirmed[0].tournament!;
  return `/arena/${t.slug ?? t.id}/hub`;
}

export async function getMyTournaments(): Promise<MyTournamentRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  return safeSelect<MyTournamentRow>(
    () =>
      supabase
        .from("tournament_registrations")
        .select("reg_status:status, payment_status, tournament:tournaments(id, slug, name, game_slug, status)")
        .eq("player_id", user.id)
        .order("created_at", { ascending: false }) as unknown as PromiseLike<{
        data: MyTournamentRow[] | null;
        error: unknown;
      }>
  );
}

export type MyMatchRow = {
  id: string;
  tournament_id: string;
  round: number;
  scheduled_at: string | null;
  status: string;
  home_id: string | null;
  away_id: string | null;
  home_score: number | null;
  away_score: number | null;
  home?: { display_name: string | null } | null;
  away?: { display_name: string | null } | null;
  tournament?: { name: string; slug: string | null } | null;
};

export async function getMyUpcomingMatches(): Promise<MyMatchRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  return safeSelect<MyMatchRow>(
    () =>
      supabase
        .from("matches")
        .select(
          "id, tournament_id, round, scheduled_at, status, home_id, away_id, home_score, away_score, home:profiles!matches_home_id_fkey(display_name), away:profiles!matches_away_id_fkey(display_name), tournament:tournaments(name, slug)"
        )
        .or(`home_id.eq.${user.id},away_id.eq.${user.id}`)
        .in("status", ["scheduled", "live"])
        .order("scheduled_at", { ascending: true, nullsFirst: false })
        .limit(10) as unknown as PromiseLike<{ data: MyMatchRow[] | null; error: unknown }>
  );
}

// ---- Featured players (spec §21) ------------------------------------
export type FeaturedPlayer = {
  id: string;
  player_id: string | null;
  title: string | null;
  game_slug: string | null;
  achievement: string | null;
  description: string | null;
  image_url: string | null;
  featured_until: string | null;
  player?: { display_name: string | null; username: string | null; avatar_url: string | null; country: string | null } | null;
};

export async function getActiveFeaturedPlayers(limit = 3): Promise<FeaturedPlayer[]> {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  return safeSelect<FeaturedPlayer>(
    () =>
      supabase
        .from("featured_players")
        .select(
          "id, player_id, title, game_slug, achievement, description, image_url, featured_until, player:profiles!featured_players_player_id_fkey(display_name, username, avatar_url, country)"
        )
        .eq("is_active", true)
        .or(`featured_until.is.null,featured_until.gt.${nowIso}`)
        .order("created_at", { ascending: false })
        .limit(limit) as unknown as PromiseLike<{ data: FeaturedPlayer[] | null; error: unknown }>
  );
}

// ---- Homepage settings (spec §3) ------------------------------------
export type HomepageSettings = {
  banner_title: string | null;
  banner_description: string | null;
  banner_image_url: string | null;
  banner_cta_label: string | null;
  banner_cta_href: string | null;
  featured_tournament_id: string | null;
  show_tournaments: boolean;
  show_live: boolean;
  show_players: boolean;
  show_rankings: boolean;
  show_marketplace: boolean;
  show_winners: boolean;
  show_events: boolean;
  show_community: boolean;
};

const HOMEPAGE_DEFAULTS: HomepageSettings = {
  banner_title: null,
  banner_description: null,
  banner_image_url: null,
  banner_cta_label: null,
  banner_cta_href: null,
  featured_tournament_id: null,
  show_tournaments: true,
  show_live: true,
  show_players: true,
  show_rankings: true,
  show_marketplace: true,
  show_winners: true,
  show_events: true,
  show_community: true,
};

export async function getHomepageSettings(): Promise<HomepageSettings> {
  const supabase = await createClient();
  try {
    const { data } = await supabase.from("homepage_settings").select("*").eq("id", 1).maybeSingle();
    if (!data) return HOMEPAGE_DEFAULTS;
    return { ...HOMEPAGE_DEFAULTS, ...(data as Partial<HomepageSettings>) };
  } catch {
    return HOMEPAGE_DEFAULTS;
  }
}

// ---- Recent tournament winners (spec §2 homepage) -------------------
export type RecentWinner = {
  tournament_id: string;
  tournament_name: string;
  game_slug: string | null;
  player: { display_name: string | null; username: string | null; avatar_url: string | null } | null;
};

export async function getRecentWinners(limit = 4): Promise<RecentWinner[]> {
  const supabase = await createClient();
  // A winner = top of standings for a COMPLETED tournament.
  const completed = await getTournaments({ status: ["COMPLETED"], limit });
  const winners: RecentWinner[] = [];
  for (const t of completed) {
    const table = await getStandings(t.id);
    if (table.length) {
      const top = table[0];
      winners.push({
        tournament_id: t.id,
        tournament_name: t.name,
        game_slug: t.game_slug,
        player: {
          display_name: top.display_name,
          username: top.username,
          avatar_url: top.avatar_url,
        },
      });
    }
  }
  return winners;
}

// ---- Public confirmed roster (spec: Players tab) --------------------
export type TournamentPlayer = {
  player_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  country: string | null;
  joined_at: string | null;
};

export async function getTournamentPlayers(tournamentId: string): Promise<TournamentPlayer[]> {
  const supabase = await createClient();
  try {
    const { data, error } = await supabase.rpc("tournament_players", { tid: tournamentId });
    if (error) return [];
    return (data as TournamentPlayer[]) ?? [];
  } catch {
    return [];
  }
}

// ---- Leaderboards (spec: Leaderboards tab) --------------------------
// Derived from real, public data: standings (top scorers / most wins) +
// completed matches (clean sheets). No per-goal-scorer table needed.
export type LeaderRow = {
  player_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  value: number;
};

export type Leaderboards = {
  scorers: LeaderRow[];
  wins: LeaderRow[];
  cleanSheets: LeaderRow[];
};

export function buildLeaderboards(standings: StandingRow[], matches: MatchRow[]): Leaderboards {
  const meta = (s: StandingRow) => ({
    player_id: s.player_id,
    display_name: s.display_name,
    username: s.username,
    avatar_url: s.avatar_url,
  });

  const scorers = standings
    .filter((s) => s.goals_for > 0)
    .map((s) => ({ ...meta(s), value: s.goals_for }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  const wins = standings
    .filter((s) => s.wins > 0)
    .map((s) => ({ ...meta(s), value: s.wins }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // Clean sheet = a completed match where the player conceded 0.
  const cs: Record<string, number> = {};
  for (const m of matches) {
    if (m.status !== "completed" || m.home_score == null || m.away_score == null) continue;
    if (m.home_id && m.away_score === 0) cs[m.home_id] = (cs[m.home_id] ?? 0) + 1;
    if (m.away_id && m.home_score === 0) cs[m.away_id] = (cs[m.away_id] ?? 0) + 1;
  }
  const byId = new Map(standings.map((s) => [s.player_id, s]));
  const cleanSheets = Object.entries(cs)
    .map(([pid, value]) => {
      const s = byId.get(pid);
      return {
        player_id: pid,
        display_name: s?.display_name ?? null,
        username: s?.username ?? null,
        avatar_url: s?.avatar_url ?? null,
        value,
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  return { scorers, wins, cleanSheets };
}

// ---- One player's record within a tournament (My Record tab) --------
export type PlayerRecord = {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  rank: number | null;
  form: FormResult[];
};

export function buildPlayerRecord(
  playerId: string,
  standings: StandingRow[],
  matches: MatchRow[]
): PlayerRecord | null {
  const idx = standings.findIndex((s) => s.player_id === playerId);
  const s = idx >= 0 ? standings[idx] : null;
  const form = computeForm(matches)[playerId] ?? [];
  if (!s) {
    return { played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, points: 0, rank: null, form };
  }
  return {
    played: s.played,
    wins: s.wins,
    draws: s.draws,
    losses: s.losses,
    goalsFor: s.goals_for,
    goalsAgainst: s.goals_against,
    points: s.points,
    rank: idx + 1,
    form,
  };
}

// ---- Platform-wide stats (spec §6, §24) -----------------------------
export type PlatformStats = {
  totalUsers: number;
  gamingPlayers: number;
  sellers: number;
  buyers: number;
  totalTournaments: number;
  activeTournaments: number;
  upcomingTournaments: number;
  completedTournaments: number;
};

async function count(table: string, apply?: (q: any) => any): Promise<number> {
  const supabase = await createClient();
  try {
    let q: any = supabase.from(table).select("id", { count: "exact", head: true });
    if (apply) q = apply(q);
    const { count } = await q;
    return count ?? 0;
  } catch {
    return 0;
  }
}

async function distinctCount(table: string, column: string, apply?: (q: any) => any): Promise<number> {
  const supabase = await createClient();
  try {
    let q: any = supabase.from(table).select(column);
    if (apply) q = apply(q);
    const { data } = await q;
    const set = new Set((data ?? []).map((r: any) => r[column]).filter(Boolean));
    return set.size;
  } catch {
    return 0;
  }
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const [
    totalUsers,
    gamingPlayers,
    sellers,
    buyers,
    totalTournaments,
    activeTournaments,
    upcomingTournaments,
    completedTournaments,
  ] = await Promise.all([
    count("profiles"),
    distinctCount("tournament_registrations", "player_id", (q) => q.eq("status", "confirmed")),
    distinctCount("listings", "seller_id"),
    distinctCount("orders", "buyer_id"),
    count("tournaments"),
    count("tournaments", (q) => q.eq("status", "LIVE")),
    count("tournaments", (q) => q.in("status", ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED"])),
    count("tournaments", (q) => q.eq("status", "COMPLETED")),
  ]);
  return {
    totalUsers,
    gamingPlayers,
    sellers,
    buyers,
    totalTournaments,
    activeTournaments,
    upcomingTournaments,
    completedTournaments,
  };
}
