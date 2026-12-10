import { createClient } from "@/lib/supabase/server";
import { getStandings, getMatches, getTournamentPlayers, type TournamentRow } from "@/lib/tournaments";
import { getTournamentAnnouncements } from "@/lib/announcements";
import { gameLabel } from "@/components/TournamentCard";
import type { HubFixture, HubResult, HubStanding, BracketMatch } from "@/lib/demoHub";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Real, per-tournament data for the participant hub — mapped into the exact
// shapes the hub already renders. Nothing is faked: fixtures/standings/results/
// players/chat all come from the live tables (spec §32 — one continuous record).
export type HubData = {
  tournament: {
    name: string; subtitle: string; game: string; location: string; dates: string;
    status: string; format: string; formatType: "group_knockout" | "league";
    players: number; entryFee: string; prizePool: string; statusLabel: string; organizer: string;
  };
  me: {
    name: string;
    username: string;
    club: string;
    verified: boolean;
    playerId?: string;
    avatarUrl?: string | null;
  };
  myStats: { matches: number; wins: number; draws: number; losses: number; points: number; position: string };
  nextMatch: {
    matchId: string;
    matchday: string;
    home: { name: string; club: string; playerId?: string; avatarUrl?: string | null };
    away: { name: string; club: string; playerId?: string; avatarUrl?: string | null };
    when: string;
    time: string;
    isHome: boolean;
    status: string;
    homeScore: number | null;
    awayScore: number | null;
  } | null;
  fixtures: HubFixture[];
  standings: HubStanding[];
  results: HubResult[];
  topScorers: { pos: number; player: string; goals: number; mine?: boolean }[];
  topAssists: { pos: number; player: string; assists: number; mine?: boolean }[];
  announcements: { title: string; body: string; time: string }[];
  chat: { user: string; admin: boolean; text: string; time: string }[];
  players: { name: string; club: string; mine?: boolean; playerId?: string; avatarUrl?: string | null }[];
  rules: string[];
  groups: { name: string; rows: HubStanding[] }[];
  bracket: BracketMatch[];
  champion: string;
  fullSchedule: { round: string; fixtures: HubFixture[] }[];
  matchdays: string[];
  isWinner: boolean;
};

const naira = (n: number | null | undefined) => (n ? `₦${Number(n).toLocaleString()}` : "");
function timeLabel(iso: string | null) {
  if (!iso) return "TBA";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "TBA" : d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
}
function dateLabel(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short" }) + `, ${timeLabel(iso)}`;
}
function whenLabel(iso: string | null) {
  if (!iso) return "TBA";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "TBA";
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Today";
  return d.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" });
}
function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export async function getHubData(t: TournamentRow, userId: string | null): Promise<HubData> {
  const supabase = await createClient();
  const [standings, matches, roster, anns, { data: profile }, { data: myReg }, { data: chatRows }] = await Promise.all([
    getStandings(t.id),
    getMatches(t.id),
    getTournamentPlayers(t.id),
    getTournamentAnnouncements(t.id),
    userId ? supabase.from("profiles").select("display_name, username, avatar_url").eq("id", userId).maybeSingle() : Promise.resolve({ data: null }),
    userId ? supabase.from("tournament_registrations").select("team_name").eq("tournament_id", t.id).eq("player_id", userId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("chat_messages").select("body, created_at, user_id, user:profiles!chat_messages_user_id_fkey(display_name, username)").eq("scope", "tournament").eq("tournament_id", t.id).order("created_at", { ascending: true }).limit(50),
  ]);

  // player meta (name + club + id) from the public roster, plus any match players.
  const meta: Record<string, { name: string; club: string; avatarUrl: string | null }> = {};
  roster.forEach((p: any) => {
    meta[p.player_id] = {
      name: p.display_name || p.username || "Player",
      club: p.country || "G2X Player",
      avatarUrl: p.avatar_url ?? null,
    };
  });
  matches.forEach((m: any) => {
    if (m.home_id && !meta[m.home_id]) {
      meta[m.home_id] = {
        name: m.home?.display_name || m.home?.username || "Player",
        club: "",
        avatarUrl: m.home?.avatar_url ?? null,
      };
    }
    if (m.away_id && !meta[m.away_id]) {
      meta[m.away_id] = {
        name: m.away?.display_name || m.away?.username || "Player",
        club: "",
        avatarUrl: m.away?.avatar_url ?? null,
      };
    }
  });
  standings.forEach((s: any) => {
    if (s.player_id && !meta[s.player_id]) {
      meta[s.player_id] = {
        name: s.display_name || s.username || "Player",
        club: "",
        avatarUrl: s.avatar_url ?? null,
      };
    } else if (s.player_id && meta[s.player_id] && s.avatar_url) {
      meta[s.player_id].avatarUrl = s.avatar_url;
    }
  });
  const nameOf = (id: string | null) => (id && meta[id]?.name) || "TBD";
  const clubOf = (id: string | null) => (id && meta[id]?.club) || "";
  const avatarOf = (id: string | null) => (id && meta[id]?.avatarUrl) ?? null;
  const isMine = (m: any) => !!userId && (m.home_id === userId || m.away_id === userId);

  const toFixture = (m: any): HubFixture => ({
    home: nameOf(m.home_id),
    homeClub: clubOf(m.home_id),
    away: nameOf(m.away_id),
    awayClub: clubOf(m.away_id),
    homePlayerId: m.home_id ?? undefined,
    awayPlayerId: m.away_id ?? undefined,
    homeAvatarUrl: avatarOf(m.home_id),
    awayAvatarUrl: avatarOf(m.away_id),
    homeScore: m.home_score,
    awayScore: m.away_score,
    status: m.status === "completed" ? "completed" : "scheduled",
    time: m.status === "completed" ? undefined : timeLabel(m.scheduled_at),
    mine: isMine(m),
  });

  const stand: HubStanding[] = standings.map((s: any, i: number) => ({
    pos: i + 1,
    player: s.display_name || s.username || "Player",
    playerId: s.player_id,
    avatarUrl: s.avatar_url ?? avatarOf(s.player_id),
    p: s.played,
    w: s.wins,
    d: s.draws,
    l: s.losses,
    gf: s.goals_for,
    ga: s.goals_against,
    gd: s.goal_difference,
    pts: s.points,
    mine: s.player_id === userId,
  }));

  const fixtures = matches.map(toFixture);
  const results: HubResult[] = matches
    .filter((m: any) => m.status === "completed" || m.status === "reported")
    .map((m: any) => ({
      matchday: `Matchday ${m.round}`,
      home: nameOf(m.home_id),
      homeClub: clubOf(m.home_id),
      away: nameOf(m.away_id),
      awayClub: clubOf(m.away_id),
      homePlayerId: m.home_id ?? undefined,
      awayPlayerId: m.away_id ?? undefined,
      homeAvatarUrl: avatarOf(m.home_id),
      awayAvatarUrl: avatarOf(m.away_id),
      homeScore: m.home_score,
      awayScore: m.away_score,
      date: dateLabel(m.scheduled_at),
      verified: m.status === "completed",
      upcoming: false,
      mine: isMine(m),
    }));

  const rounds = [...new Set(matches.map((m: any) => m.round))].sort((a, b) => (a as number) - (b as number));
  const fullSchedule = rounds.map((r) => ({ round: `Matchday ${r}`, fixtures: matches.filter((m: any) => m.round === r).map(toFixture) }));
  const matchdays = rounds.map((r) => `Matchday ${r}`);

  const myIdx = standings.findIndex((s: any) => s.player_id === userId);
  const myRow: any = myIdx >= 0 ? standings[myIdx] : null;
  const myStats = myRow
    ? { matches: myRow.played, wins: myRow.wins, draws: myRow.draws, losses: myRow.losses, points: myRow.points, position: ordinal(myIdx + 1) }
    : { matches: 0, wins: 0, draws: 0, losses: 0, points: 0, position: "—" };

  // My next actionable match: still to play (scheduled) OR already reported by
  // me/opponent and waiting on admin confirmation (so the hub can show status).
  const myNext: any = userId
    ? matches.find((m: any) => (m.home_id === userId || m.away_id === userId) && (m.status === "scheduled" || m.status === "reported"))
    : null;
  const nextMatch = myNext
    ? {
        matchId: myNext.id,
        matchday: `Matchday ${myNext.round}`,
        home: {
          name: nameOf(myNext.home_id),
          club: clubOf(myNext.home_id),
          playerId: myNext.home_id ?? undefined,
          avatarUrl: avatarOf(myNext.home_id),
        },
        away: {
          name: nameOf(myNext.away_id),
          club: clubOf(myNext.away_id),
          playerId: myNext.away_id ?? undefined,
          avatarUrl: avatarOf(myNext.away_id),
        },
        when: whenLabel(myNext.scheduled_at),
        time: timeLabel(myNext.scheduled_at),
        isHome: myNext.home_id === userId,
        status: myNext.status,
        homeScore: myNext.home_score,
        awayScore: myNext.away_score,
      }
    : null;

  const players = roster.map((p: any) => ({
    name: p.display_name || p.username || "Player",
    club: p.country || "G2X Player",
    mine: p.player_id === userId,
    playerId: p.player_id,
    avatarUrl: p.avatar_url ?? null,
  }));

  const chat = (chatRows as any[] ?? []).map((c) => ({
    user: c.user?.display_name || c.user?.username || "Player",
    admin: false,
    text: c.body,
    time: timeLabel(c.created_at),
  }));

  const isCompleted = t.status === "COMPLETED";
  const champion = isCompleted && stand.length > 0 ? stand[0].player : "";
  const isWinner = isCompleted && stand.length > 0 && standings[0]?.player_id === userId;

  const location = [t.state, t.country].filter(Boolean).join(", ") || t.region || "Online";
  const dateRange = (() => {
    const a = t.starts_at ? new Date(t.starts_at) : null;
    const b = t.ends_at ? new Date(t.ends_at) : null;
    if (!a || isNaN(a.getTime())) return "TBA";
    const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    const s = a.toLocaleDateString("en-NG", o);
    return b && !isNaN(b.getTime()) ? `${s} – ${b.toLocaleDateString("en-NG", o)}, ${b.getFullYear()}` : `${s}, ${a.getFullYear()}`;
  })();

  return {
    tournament: {
      name: t.name, subtitle: `${gameLabel(t.game_slug)} Tournament`, game: gameLabel(t.game_slug), location, dates: dateRange,
      status: t.status, format: t.format, formatType: t.format === "group_knockout" ? "group_knockout" : "league",
      players: t.max_players ?? 0, entryFee: t.registration_fee > 0 ? naira(t.registration_fee) : "Free",
      prizePool: t.prize_type === "cash" && t.prize_pool ? naira(t.prize_pool) : t.prize_description || "Trophy & Glory",
      statusLabel: isCompleted ? "Completed" : t.status === "LIVE" ? "Live" : "Open", organizer: "G2X Gaming",
    },
    me: {
      name: (profile as any)?.display_name || (profile as any)?.username || "G2X Player",
      username: (profile as any)?.username || "player",
      club: (myReg as any)?.team_name || "",
      verified: true,
      playerId: userId ?? undefined,
      avatarUrl: (profile as any)?.avatar_url ?? null,
    },
    myStats,
    nextMatch,
    fixtures,
    standings: stand,
    results,
    topScorers: [],
    topAssists: [],
    announcements: anns.map((a) => ({ title: a.title, body: a.body, time: timeLabel(a.created_at) })),
    chat,
    players,
    rules: t.rules ? t.rules.split(/\n+/).map((r) => r.trim()).filter(Boolean) : [],
    groups: [],
    bracket: [],
    champion,
    fullSchedule,
    matchdays: matchdays.length ? matchdays : ["Matchday 1"],
    isWinner,
  };
}
