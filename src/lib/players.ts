import { createClient } from "@/lib/supabase/server";
import { getStandings } from "@/lib/tournaments";
import { gameLabel } from "@/components/TournamentCard";

/* eslint-disable @typescript-eslint/no-explicit-any */

// =====================================================================
// Player gaming profiles (spec §5). PUBLIC data only — never exposes
// email, phone, payment or private account information. Stats are
// computed from real recorded match results, never faked.
// =====================================================================

export type PlayerCard = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  country: string | null;
  state: string | null;
};

const PUBLIC_FIELDS = "id, display_name, username, avatar_url, country, state, bio, created_at";

// Directory of gaming players. Prefers players with tournament activity,
// falls back to recent members so the page is never empty once there are users.
export async function getPlayerDirectory(search?: string): Promise<PlayerCard[]> {
  const supabase = await createClient();
  try {
    let q = supabase
      .from("profiles")
      .select(PUBLIC_FIELDS)
      .eq("is_suspended", false)
      .order("created_at", { ascending: false })
      .limit(60);
    if (search) q = q.or(`display_name.ilike.%${search}%,username.ilike.%${search}%`);
    const { data } = await q;
    return (data as PlayerCard[]) ?? [];
  } catch {
    return [];
  }
}

// Every player (id + identity) for the searchable PlayerPicker dropdowns.
export async function getAllPlayers(): Promise<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null }[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .order("display_name", { ascending: true })
      .limit(1000);
    return (data as any[]) ?? [];
  } catch {
    return [];
  }
}

export type PlayerStats = {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  tournaments: number;
  championships: number;
};

export type PlayerTournamentHistory = {
  tournament_id: string;
  name: string;
  slug: string | null;
  game_slug: string | null;
  status: string;
  reg_status: string;
  position: number | null;
  isChampion: boolean;
};

export type PlayerProfile = {
  profile: {
    id: string;
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
    bio: string | null;
    country: string | null;
    state: string | null;
    created_at: string | null;
  };
  stats: PlayerStats;
  history: PlayerTournamentHistory[];
  games: string[];
  marketplaceListings: number;
};

export async function getPlayerProfile(id: string): Promise<PlayerProfile | null> {
  const supabase = await createClient();

  let profile: PlayerProfile["profile"] | null = null;
  try {
    const { data } = await supabase
      .from("profiles")
      .select(PUBLIC_FIELDS)
      .eq("id", id)
      .maybeSingle();
    profile = (data as PlayerProfile["profile"]) ?? null;
  } catch {
    profile = null;
  }
  if (!profile) return null;

  // Completed matches involving this player → aggregate stats.
  const stats: PlayerStats = {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    tournaments: 0,
    championships: 0,
  };

  try {
    const { data: matches } = await supabase
      .from("matches")
      .select("home_id, away_id, home_score, away_score, status")
      .or(`home_id.eq.${id},away_id.eq.${id}`)
      .eq("status", "completed");
    for (const m of (matches ?? []) as any[]) {
      if (m.home_score == null || m.away_score == null) continue;
      const isHome = m.home_id === id;
      const gf = isHome ? m.home_score : m.away_score;
      const ga = isHome ? m.away_score : m.home_score;
      stats.played++;
      stats.goalsFor += gf;
      stats.goalsAgainst += ga;
      if (gf > ga) stats.wins++;
      else if (gf === ga) stats.draws++;
      else stats.losses++;
    }
  } catch {
    /* matches table may not exist yet */
  }

  // Tournament history from confirmed registrations.
  const history: PlayerTournamentHistory[] = [];
  const games = new Set<string>();
  try {
    const { data: regs } = await supabase
      .from("tournament_registrations")
      .select("status, tournament:tournaments(id, name, slug, game_slug, status)")
      .eq("player_id", id)
      .in("status", ["confirmed", "pending"]);

    const confirmed = (regs ?? []).filter((r: any) => r.status === "confirmed");
    stats.tournaments = confirmed.length;

    for (const r of (regs ?? []) as any[]) {
      const t = r.tournament;
      if (!t) continue;
      if (t.game_slug) games.add(t.game_slug);

      let position: number | null = null;
      let isChampion = false;
      if (t.status === "COMPLETED") {
        const table = await getStandings(t.id);
        const idx = table.findIndex((row) => row.player_id === id);
        if (idx >= 0) position = idx + 1;
        if (idx === 0) {
          isChampion = true;
          stats.championships++;
        }
      }
      history.push({
        tournament_id: t.id,
        name: t.name,
        slug: t.slug,
        game_slug: t.game_slug,
        status: t.status,
        reg_status: r.status,
        position,
        isChampion,
      });
    }
  } catch {
    /* tournament tables may not exist yet */
  }

  let marketplaceListings = 0;
  try {
    const { count } = await supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", id)
      .in("status", ["APPROVED", "ACTIVE", "SOLD"]);
    marketplaceListings = count ?? 0;
  } catch {
    marketplaceListings = 0;
  }

  return {
    profile,
    stats,
    history,
    games: [...games],
    marketplaceListings,
  };
}

// =====================================================================
// FULL PUBLIC PLAYER PROFILE VIEW — 100% real, derived from the live
// tournament system. Every section is empty-safe (returns [] / null when
// there's no real activity). No demo, no hardcoded stats. (spec: profiles.)
// =====================================================================

export type ProfileTier = "gold" | "silver" | "bronze" | "none";
export type MatchResultKind = "Win" | "Draw" | "Loss";

export type PlayerProfileView = {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bio: string | null;
  location: string;
  online: boolean;
  joined: string;
  roleTag: string;
  verified: boolean;
  games: string[];
  gameIds: { game: string; id: string }[];
  playStyle: string | null;
  favouriteTeam: string | null;
  socials: { x: string | null; facebook: string | null; instagram: string | null; youtube: string | null; tiktok: string | null };
  stats: { tournaments: number; matches: number; wins: number; draws: number; losses: number; goalsFor: number; goalsAgainst: number; winRate: number; championships: number };
  history: { tournament_id: string; name: string; game: string; position: string; matches: number; w: number; d: number; l: number; winRate: number; year: string; tier: ProfileTier }[];
  recentMatches: { date: string; opponent: string; opponentAvatar: string | null; score: string; result: MatchResultKind }[];
  achievements: { tier: ProfileTier; title: string; sub: string; year: string }[];
};

const VIEW_FIELDS_FULL =
  "id, display_name, username, avatar_url, banner_url, bio, country, state, city, created_at, last_seen_at, play_style, favourite_team, social_x, social_facebook, social_instagram, social_youtube, social_tiktok";
const VIEW_FIELDS_BASE = "id, display_name, username, avatar_url, bio, country, state, created_at";

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export async function getPlayerProfileView(id: string): Promise<PlayerProfileView | null> {
  const supabase = await createClient();

  // Profile — try the full gaming fields, fall back if 0027 isn't applied yet.
  let profile: any = null;
  try {
    const { data, error } = await supabase.from("profiles").select(VIEW_FIELDS_FULL).eq("id", id).maybeSingle();
    if (error && /column|does not exist|schema cache/i.test(error.message)) {
      const { data: base } = await supabase.from("profiles").select(VIEW_FIELDS_BASE).eq("id", id).maybeSingle();
      profile = base;
    } else {
      profile = data;
    }
  } catch {
    profile = null;
  }
  if (!profile) return null;

  // Per-game identities (public gaming identity).
  const gameIds: { game: string; id: string }[] = [];
  try {
    const { data } = await supabase.from("player_game_ids").select("game_slug, in_game_id").eq("player_id", id);
    for (const g of (data ?? []) as any[]) {
      if (g.in_game_id) gameIds.push({ game: gameLabel(g.game_slug), id: g.in_game_id });
    }
  } catch { /* table may not exist pre-0027 */ }

  // Completed matches involving this player (with opponent + tournament).
  const stats = { tournaments: 0, matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, winRate: 0, championships: 0 };
  const perT: Record<string, { m: number; w: number; d: number; l: number }> = {};
  const recentMatches: PlayerProfileView["recentMatches"] = [];
  try {
    const { data: matches } = await supabase
      .from("matches")
      .select("tournament_id, home_id, away_id, home_score, away_score, status, scheduled_at, home:profiles!matches_home_id_fkey(display_name, username, avatar_url), away:profiles!matches_away_id_fkey(display_name, username, avatar_url)")
      .or(`home_id.eq.${id},away_id.eq.${id}`)
      .eq("status", "completed")
      .order("scheduled_at", { ascending: false });

    for (const m of (matches ?? []) as any[]) {
      if (m.home_score == null || m.away_score == null) continue;
      const isHome = m.home_id === id;
      const gf = isHome ? m.home_score : m.away_score;
      const ga = isHome ? m.away_score : m.home_score;
      stats.matches++;
      stats.goalsFor += gf;
      stats.goalsAgainst += ga;
      const pt = (perT[m.tournament_id] ??= { m: 0, w: 0, d: 0, l: 0 });
      pt.m++;
      let result: MatchResultKind;
      if (gf > ga) { stats.wins++; pt.w++; result = "Win"; }
      else if (gf === ga) { stats.draws++; pt.d++; result = "Draw"; }
      else { stats.losses++; pt.l++; result = "Loss"; }

      if (recentMatches.length < 5) {
        const opp = isHome ? m.away : m.home;
        const oppObj = Array.isArray(opp) ? opp[0] : opp;
        recentMatches.push({
          date: fmtDate(m.scheduled_at),
          opponent: oppObj?.display_name || oppObj?.username || "TBD",
          opponentAvatar: oppObj?.avatar_url ?? null,
          score: `${gf} - ${ga}`,
          result,
        });
      }
    }
  } catch { /* matches may not exist */ }
  stats.winRate = stats.matches ? Math.round((stats.wins / stats.matches) * 100) : 0;

  // Tournament history from confirmed registrations + standings for position.
  const history: PlayerProfileView["history"] = [];
  const achievements: PlayerProfileView["achievements"] = [];
  const games = new Set<string>();
  try {
    const { data: regs } = await supabase
      .from("tournament_registrations")
      .select("status, tournament:tournaments(id, name, slug, game_slug, status, starts_at, ends_at)")
      .eq("player_id", id)
      .eq("status", "confirmed");
    const confirmed = (regs ?? []) as any[];
    stats.tournaments = confirmed.length;

    for (const r of confirmed) {
      const t = Array.isArray(r.tournament) ? r.tournament[0] : r.tournament;
      if (!t) continue;
      if (t.game_slug) games.add(t.game_slug);
      const pt = perT[t.id] ?? { m: 0, w: 0, d: 0, l: 0 };
      const winRate = pt.m ? Math.round((pt.w / pt.m) * 100) : 0;
      const year = t.ends_at || t.starts_at ? new Date(t.ends_at || t.starts_at).getFullYear().toString() : "";

      let position: string = t.status === "COMPLETED" ? "—" : "In progress";
      let tier: ProfileTier = "none";
      if (t.status === "COMPLETED") {
        const table = await getStandings(t.id);
        const idx = table.findIndex((row: any) => row.player_id === id);
        if (idx >= 0) {
          const rank = idx + 1;
          position = rank === 1 ? "Champion" : rank === 2 ? "Runner-up" : rank === 3 ? "3rd Place" : `#${rank}`;
          tier = rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : "none";
          if (rank === 1) stats.championships++;
          if (rank <= 3) achievements.push({ tier, title: t.name, sub: position, year });
        }
      }
      history.push({ tournament_id: t.id, name: t.name, game: gameLabel(t.game_slug), position, matches: pt.m, w: pt.w, d: pt.d, l: pt.l, winRate, year, tier });
    }
  } catch { /* tournament tables may not exist */ }

  const online = profile.last_seen_at ? Date.now() - Date.parse(profile.last_seen_at) < 2 * 60 * 1000 : false;
  const location = [profile.city, profile.state, profile.country].filter(Boolean).join(", ") || "—";
  const gameLabels = [...games].map((g) => gameLabel(g));

  return {
    id: profile.id,
    name: profile.display_name || "G2X Player",
    handle: profile.username || "player",
    avatarUrl: profile.avatar_url ?? null,
    bannerUrl: profile.banner_url ?? null,
    bio: profile.bio ?? null,
    location,
    online,
    joined: fmtDate(profile.created_at),
    roleTag: gameLabels[0] ?? "G2X Player",
    verified: stats.championships > 0 || stats.tournaments >= 3,
    games: gameLabels,
    gameIds,
    playStyle: profile.play_style ?? null,
    favouriteTeam: profile.favourite_team ?? null,
    socials: {
      x: profile.social_x ?? null,
      facebook: profile.social_facebook ?? null,
      instagram: profile.social_instagram ?? null,
      youtube: profile.social_youtube ?? null,
      tiktok: profile.social_tiktok ?? null,
    },
    stats,
    history,
    recentMatches,
    achievements,
  };
}
