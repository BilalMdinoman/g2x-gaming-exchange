import { createClient } from "@/lib/supabase/server";
import { getCurrentRole } from "@/lib/roles";
import type { TournamentRow } from "@/lib/tournaments";
import { gameLabel } from "@/components/TournamentCard";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Map the raw tournament status to the admin dashboard's labels.
function statusLabel(s: string): "Ongoing" | "Upcoming" | "Completed" | "Cancelled" | "Draft" {
  if (s === "LIVE") return "Ongoing";
  if (s === "COMPLETED") return "Completed";
  if (s === "CANCELLED") return "Cancelled";
  if (s === "DRAFT") return "Draft";
  return "Upcoming";
}

export type LiveTournamentRow = { id: string; title: string; game: string; players: string; status: string; reg: string; poster: string | null };
export type OverviewActivity = { color: string; title: string; sub: string; at: string; href: string };
export type OverviewPending = { key: string; icon: string; color: string; count: string; sub: string; href: string };

export type GamingOverview = {
  scoped: boolean; // true = normal admin (only their tournaments)
  totalPlayers: number;
  activeTournaments: number;
  upcomingTournaments: number;
  completedTournaments: number;
  cancelledTournaments: number;
  pendingRegistrations: number;
  resultsAwaiting: number;
  openIssues: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  liveTournaments: LiveTournamentRow[];
  recent: OverviewActivity[];
  pending: OverviewPending[];
};

const OVERVIEW_EMPTY: GamingOverview = {
  scoped: false,
  totalPlayers: 0,
  activeTournaments: 0,
  upcomingTournaments: 0,
  completedTournaments: 0,
  cancelledTournaments: 0,
  pendingRegistrations: 0,
  resultsAwaiting: 0,
  openIssues: 0,
  totalRevenue: 0,
  totalExpenses: 0,
  netProfit: 0,
  liveTournaments: [],
  recent: [],
  pending: [],
};

// Live command-center summary. All numbers come from the real tables; scoped
// by role via RLS + explicit assignment filter (Super Admin = all, normal
// gaming admin = only tournaments assigned to them — spec §1, §16, §22).
export async function getGamingOverview(): Promise<GamingOverview> {
  const supabase = await createClient();
  const role = await getCurrentRole();
  try {
    let tq = supabase
      .from("tournaments")
      .select("id, name, game_slug, max_players, status, registration_closes_at, created_at, poster_url, banner_url")
      .order("created_at", { ascending: false });
    if (!role.isSuperAdmin) tq = tq.eq("assigned_admin_id", role.userId ?? "");
    const { data: tData } = await tq;
    const ts = (tData as any[]) ?? [];

    const activeTournaments = ts.filter((t) => t.status === "LIVE").length;
    const upcomingTournaments = ts.filter((t) => ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED"].includes(t.status)).length;
    const completedTournaments = ts.filter((t) => t.status === "COMPLETED").length;
    const cancelledTournaments = ts.filter((t) => t.status === "CANCELLED").length;

    if (ts.length === 0) {
      return { ...OVERVIEW_EMPTY, scoped: !role.isSuperAdmin };
    }
    const ids = ts.map((t) => t.id);

    const [{ data: rData }, { data: lData }, { data: mData }] = await Promise.all([
      supabase
        .from("tournament_registrations")
        .select("id, tournament_id, player_id, amount_paid, status, created_at, team_name, player:profiles!tournament_registrations_player_id_fkey(display_name, username)")
        .in("tournament_id", ids)
        .order("created_at", { ascending: false }),
      supabase.from("tournament_ledger").select("direction, amount").in("tournament_id", ids),
      supabase
        .from("matches")
        .select("id, tournament_id, status, updated_at, home_score, away_score, round")
        .in("tournament_id", ids)
        .order("updated_at", { ascending: false }),
    ]);

    const rg = (rData as any[]) ?? [];
    const lg = (lData as any[]) ?? [];
    const mt = (mData as any[]) ?? [];

    const confirmed = rg.filter((r) => r.status === "confirmed");
    const pendingRegistrations = rg.filter((r) => r.status === "pending").length;
    const totalPlayers = new Set(confirmed.map((r) => r.player_id)).size;
    const registrationRevenue = confirmed.reduce((s, r) => s + Number(r.amount_paid ?? 0), 0);

    const ledgerIncome = lg.filter((l) => l.direction === "income").reduce((s, l) => s + Number(l.amount ?? 0), 0);
    const ledgerExpense = lg.filter((l) => l.direction === "expense").reduce((s, l) => s + Number(l.amount ?? 0), 0);
    const totalRevenue = registrationRevenue + ledgerIncome;
    const totalExpenses = ledgerExpense;

    const resultsAwaiting = mt.filter((m) => m.status === "reported").length;

    // Open issues = open disputes. Super admin sees platform disputes; scoped
    // gaming admins don't handle marketplace disputes, so 0.
    let openIssues = 0;
    if (role.isSuperAdmin) {
      try {
        const { count } = await supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "OPEN");
        openIssues = count ?? 0;
      } catch { openIssues = 0; }
    }

    // Tournament name lookup for deep-links.
    const tName: Record<string, string> = {};
    ts.forEach((t) => { tName[t.id] = t.name; });

    // Live tournaments table — confirmed player count + poster per tournament.
    const filled: Record<string, number> = {};
    confirmed.forEach((r) => { filled[r.tournament_id] = (filled[r.tournament_id] ?? 0) + 1; });
    const liveTournaments: LiveTournamentRow[] = ts.slice(0, 6).map((t) => ({
      id: t.id,
      title: t.name,
      game: t.game_slug ? gameLabel(t.game_slug) : "—",
      players: `${filled[t.id] ?? 0} / ${t.max_players}`,
      status: statusLabel(t.status),
      reg: t.status === "REGISTRATION_OPEN" ? "Open" : "Closed",
      poster: t.poster_url ?? t.banner_url ?? null,
    }));

    // Recent activity — newest registrations + confirmed results, each links to
    // the exact tab (never the generic tournament list).
    const recentRegs: OverviewActivity[] = rg.slice(0, 5).map((r) => ({
      color: "bg-brand",
      title: r.status === "confirmed" ? "Registration confirmed" : "New registration",
      sub: (r.player?.display_name || r.player?.username || "Player") + (r.team_name ? ` — ${r.team_name}` : ""),
      at: r.created_at,
      href: `/admin/tournaments/${r.tournament_id}?tab=registrations`,
    }));
    const recentResults: OverviewActivity[] = mt
      .filter((m) => m.status === "completed" && m.home_score != null)
      .slice(0, 5)
      .map((m) => ({
        color: "bg-success",
        title: "Match result recorded",
        sub: `${tName[m.tournament_id] ?? "Tournament"} · ${m.home_score} - ${m.away_score}`,
        at: m.updated_at,
        href: `/admin/tournaments/${m.tournament_id}?tab=fixtures#match-${m.id}`,
      }));
    const recent = [...recentRegs, ...recentResults]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 5);

    // Pending actions — real queues only (no fake counters).
    // Granular pending items — each deep-links to the EXACT place to act.
    const pending: OverviewPending[] = [];
    mt.filter((m) => m.status === "reported").forEach((m) => {
      pending.push({
        key: `match-${m.id}`,
        icon: "close",
        color: "text-danger",
        count: "Match result to confirm",
        sub: tName[m.tournament_id] ?? "Tournament",
        href: `/admin/tournaments/${m.tournament_id}?tab=fixtures#match-${m.id}`,
      });
    });
    rg.filter((r) => r.status === "pending").forEach((r) => {
      pending.push({
        key: `reg-${r.id}`,
        icon: "gear",
        color: "text-pending",
        count: "Registration to review",
        sub: `${r.player?.display_name || r.player?.username || "Player"} · ${tName[r.tournament_id] ?? "Tournament"}`,
        href: `/admin/tournaments/${r.tournament_id}?tab=registrations#reg-${r.id}`,
      });
    });
    if (openIssues > 0) {
      pending.push({
        key: "issues",
        icon: "shield",
        color: "text-danger",
        count: `${openIssues} open dispute${openIssues > 1 ? "s" : ""}`,
        sub: "Review and resolve",
        href: "/admin/support",
      });
    }

    return {
      scoped: !role.isSuperAdmin,
      totalPlayers,
      activeTournaments,
      upcomingTournaments,
      completedTournaments,
      cancelledTournaments,
      pendingRegistrations,
      resultsAwaiting,
      openIssues,
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      liveTournaments,
      recent,
      pending,
    };
  } catch {
    return { ...OVERVIEW_EMPTY, scoped: !role.isSuperAdmin };
  }
}

// =====================================================================
// Admin-side gaming queries. Super Admin sees everything; a normal admin
// sees only tournaments assigned to them (spec §22, §25). Defensive so
// pages never crash before migration 0016 is applied.
// =====================================================================

const TFIELDS =
  "id, slug, name, game_slug, description, poster_url, banner_url, region, country, state, type, format, max_players, min_players, registration_opens_at, registration_closes_at, starts_at, ends_at, registration_fee, prize_pool, prize_type, prize_description, rules, eligibility, contact_info, assigned_admin_id, visibility, status, points_win, points_draw, points_loss, tiebreakers, parent_tournament_id, featured, allow_simultaneous, created_at";

// Tournaments this admin may manage.
export async function getAdminTournaments(): Promise<TournamentRow[]> {
  const supabase = await createClient();
  const role = await getCurrentRole();
  try {
    let q = supabase.from("tournaments").select(TFIELDS).order("created_at", { ascending: false });
    if (!role.isSuperAdmin) q = q.eq("assigned_admin_id", role.userId ?? "");
    const { data } = await q;
    return (data as TournamentRow[]) ?? [];
  } catch {
    return [];
  }
}

export async function getAdminTournament(id: string): Promise<TournamentRow | null> {
  const supabase = await createClient();
  try {
    // select("*") so the edit form also receives the 0022 columns
    // (settings/location/prizes) when present, and stays tolerant if not.
    const { data } = await supabase.from("tournaments").select("*").eq("id", id).maybeSingle();
    return (data as TournamentRow) ?? null;
  } catch {
    return null;
  }
}

export type RegistrationRow = {
  id: string;
  player_id: string;
  registration_fee: number;
  amount_paid: number;
  payment_reference: string | null;
  receipt_url: string | null;
  payment_status: string;
  status: string;
  created_at: string;
  game_username: string | null;
  team_name: string | null;
  real_name: string | null;
  reg_country: string | null;
  reg_state: string | null;
  player?: { display_name: string | null; username: string | null; avatar_url: string | null; country: string | null } | null;
};

export async function getTournamentRegistrations(tournamentId: string): Promise<RegistrationRow[]> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("tournament_registrations")
      .select(
        "id, player_id, registration_fee, amount_paid, payment_reference, receipt_url, payment_status, status, created_at, game_username, team_name, real_name, reg_country, reg_state, player:profiles!tournament_registrations_player_id_fkey(display_name, username, avatar_url, country)"
      )
      .eq("tournament_id", tournamentId)
      .order("created_at", { ascending: false });
    return (data as unknown as RegistrationRow[]) ?? [];
  } catch {
    return [];
  }
}

export type LedgerRow = {
  id: string;
  direction: string;
  category: string | null;
  description: string | null;
  amount: number;
  created_at: string;
};

export type TournamentFinance = {
  registrationRevenue: number;
  ledgerIncome: number;
  ledgerExpense: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  totalPlayers: number;
  paidRegistrations: number;
  pendingPayments: number;
  ledger: LedgerRow[];
};

export async function getTournamentFinance(tournamentId: string): Promise<TournamentFinance> {
  const supabase = await createClient();
  const empty: TournamentFinance = {
    registrationRevenue: 0,
    ledgerIncome: 0,
    ledgerExpense: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    totalPlayers: 0,
    paidRegistrations: 0,
    pendingPayments: 0,
    ledger: [],
  };
  try {
    const [{ data: regs }, { data: ledger }] = await Promise.all([
      supabase
        .from("tournament_registrations")
        .select("amount_paid, status, payment_status")
        .eq("tournament_id", tournamentId),
      supabase
        .from("tournament_ledger")
        .select("id, direction, category, description, amount, created_at")
        .eq("tournament_id", tournamentId)
        .order("created_at", { ascending: false }),
    ]);

    const confirmed = (regs ?? []).filter((r: any) => r.status === "confirmed");
    const registrationRevenue = confirmed.reduce((s: number, r: any) => s + Number(r.amount_paid ?? 0), 0);
    const paidRegistrations = confirmed.filter((r: any) => Number(r.amount_paid ?? 0) > 0).length;
    const pendingPayments = (regs ?? []).filter((r: any) => r.status === "pending").length;

    const ledgerIncome = (ledger ?? [])
      .filter((l: any) => l.direction === "income")
      .reduce((s: number, l: any) => s + Number(l.amount ?? 0), 0);
    const ledgerExpense = (ledger ?? [])
      .filter((l: any) => l.direction === "expense")
      .reduce((s: number, l: any) => s + Number(l.amount ?? 0), 0);

    const totalRevenue = registrationRevenue + ledgerIncome;
    const totalExpenses = ledgerExpense;
    return {
      registrationRevenue,
      ledgerIncome,
      ledgerExpense,
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      totalPlayers: confirmed.length,
      paidRegistrations,
      pendingPayments,
      ledger: (ledger as LedgerRow[]) ?? [],
    };
  } catch {
    return empty;
  }
}

// Admins available to assign to a tournament (spec §22).
export async function getAssignableAdmins(): Promise<
  { id: string; display_name: string | null; username: string | null }[]
> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, username")
      .eq("role", "admin")
      .order("display_name", { ascending: true });
    return (data as any) ?? [];
  } catch {
    return [];
  }
}

// =====================================================================
// PLAYERS (spec §16/§24) — gaming players, scoped by role. Super admin sees
// everyone who has registered for any tournament; a scoped admin sees only
// players in their assigned tournaments.
// =====================================================================
export type PlayerRow = {
  id: string;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  country: string | null;
  tournaments: number;   // total registrations
  confirmed: number;     // confirmed registrations
  lastActive: string;    // most recent registration timestamp
};

export async function getGamingPlayers(): Promise<PlayerRow[]> {
  const supabase = await createClient();
  const role = await getCurrentRole();
  try {
    let tq = supabase.from("tournaments").select("id");
    if (!role.isSuperAdmin) tq = tq.eq("assigned_admin_id", role.userId ?? "");
    const { data: ts } = await tq;
    const ids = (ts as any[] ?? []).map((t) => t.id);
    if (ids.length === 0) return [];

    const { data: regs } = await supabase
      .from("tournament_registrations")
      .select("player_id, status, created_at, player:profiles!tournament_registrations_player_id_fkey(display_name, username, avatar_url, country)")
      .in("tournament_id", ids)
      .order("created_at", { ascending: false });

    const map: Record<string, PlayerRow> = {};
    (regs as any[] ?? []).forEach((r) => {
      const id = r.player_id;
      const p = (map[id] ??= {
        id,
        displayName: r.player?.display_name ?? null,
        username: r.player?.username ?? null,
        avatarUrl: r.player?.avatar_url ?? null,
        country: r.player?.country ?? null,
        tournaments: 0,
        confirmed: 0,
        lastActive: r.created_at,
      });
      p.tournaments += 1;
      if (r.status === "confirmed") p.confirmed += 1;
      if (new Date(r.created_at) > new Date(p.lastActive)) p.lastActive = r.created_at;
    });
    return Object.values(map).sort((a, b) => b.tournaments - a.tournaments);
  } catch {
    return [];
  }
}

// =====================================================================
// FINANCE (spec §27-29) — aggregate across the admin's tournaments, plus a
// per-tournament breakdown. Prize payouts (paid prize_claims) are shown as a
// separate line so they aren't confused with manual ledger expenses.
// =====================================================================
export type FinanceTournamentRow = {
  id: string;
  name: string;
  status: string;
  revenue: number;
  expenses: number;
  prizesPaid: number;
  net: number;
  players: number;
};

export type FinanceSummary = {
  scoped: boolean;
  grossRevenue: number;
  regRevenue: number;
  ledgerIncome: number;
  expenses: number;
  prizesPaid: number;
  netProfit: number;
  tournaments: FinanceTournamentRow[];
};

const FINANCE_EMPTY: FinanceSummary = {
  scoped: false, grossRevenue: 0, regRevenue: 0, ledgerIncome: 0, expenses: 0, prizesPaid: 0, netProfit: 0, tournaments: [],
};

export async function getFinanceSummary(): Promise<FinanceSummary> {
  const supabase = await createClient();
  const role = await getCurrentRole();
  try {
    let tq = supabase
      .from("tournaments")
      .select("id, name, status, created_at")
      .order("created_at", { ascending: false });
    if (!role.isSuperAdmin) tq = tq.eq("assigned_admin_id", role.userId ?? "");
    const { data: tData } = await tq;
    const ts = (tData as any[]) ?? [];
    if (ts.length === 0) return { ...FINANCE_EMPTY, scoped: !role.isSuperAdmin };
    const ids = ts.map((t) => t.id);

    const [{ data: rData }, { data: lData }, { data: pData }] = await Promise.all([
      supabase.from("tournament_registrations").select("tournament_id, amount_paid, status").in("tournament_id", ids),
      supabase.from("tournament_ledger").select("tournament_id, direction, amount").in("tournament_id", ids),
      supabase.from("prize_claims").select("tournament_id, amount, status").in("tournament_id", ids),
    ]);
    const rg = (rData as any[]) ?? [];
    const lg = (lData as any[]) ?? [];
    const pz = (pData as any[]) ?? [];

    const rows: FinanceTournamentRow[] = ts.map((t) => {
      const regs = rg.filter((r) => r.tournament_id === t.id && r.status === "confirmed");
      const revenue = regs.reduce((s, r) => s + Number(r.amount_paid ?? 0), 0)
        + lg.filter((l) => l.tournament_id === t.id && l.direction === "income").reduce((s, l) => s + Number(l.amount ?? 0), 0);
      const expenses = lg.filter((l) => l.tournament_id === t.id && l.direction === "expense").reduce((s, l) => s + Number(l.amount ?? 0), 0);
      const prizesPaid = pz.filter((p) => p.tournament_id === t.id && p.status === "paid").reduce((s, p) => s + Number(p.amount ?? 0), 0);
      return {
        id: t.id, name: t.name, status: statusLabel(t.status),
        revenue, expenses, prizesPaid, net: revenue - expenses - prizesPaid, players: regs.length,
      };
    });

    const regRevenue = rg.filter((r) => r.status === "confirmed").reduce((s, r) => s + Number(r.amount_paid ?? 0), 0);
    const ledgerIncome = lg.filter((l) => l.direction === "income").reduce((s, l) => s + Number(l.amount ?? 0), 0);
    const expenses = lg.filter((l) => l.direction === "expense").reduce((s, l) => s + Number(l.amount ?? 0), 0);
    const prizesPaid = pz.filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amount ?? 0), 0);
    const grossRevenue = regRevenue + ledgerIncome;

    return {
      scoped: !role.isSuperAdmin,
      grossRevenue, regRevenue, ledgerIncome, expenses, prizesPaid,
      netProfit: grossRevenue - expenses - prizesPaid,
      tournaments: rows,
    };
  } catch {
    return { ...FINANCE_EMPTY, scoped: !role.isSuperAdmin };
  }
}

// =====================================================================
// FINANCE DASHBOARD — the rich money view. Combines BOTH G2X money pillars:
//   • Marketplace: G2X earns commission (platform_fee) on completed orders;
//     seller earnings (price) flow through and are paid out separately.
//   • Gaming: registration fees + other income in; prizes + expenses out.
// Super admins see everything; scoped admins see only their tournaments
// (no marketplace). Adds a monthly trend, composition, money-flow figures
// and a recent-movements feed so it reads like a real finance dashboard.
// Fully defensive: any missing table/migration degrades to zeros.
// =====================================================================
export type MoneyPoint = { label: string; revenue: number; expenses: number };
export type MoneyMove = {
  kind: string;
  detail: string;
  amount: number;
  direction: "in" | "out";
  at: string | null;
};
export type Slice = { label: string; value: number; color: string };

export type FinanceDashboard = {
  scoped: boolean;
  // Headline (G2X's own money)
  totalRevenue: number; // commission + registration fees + other income
  totalExpenses: number; // prizes + ledger expenses
  netProfit: number;
  grossVolume: number; // all money processed through the platform
  // Marketplace pillar
  mkGrossVolume: number;
  mkCommission: number;
  mkSellerEarnings: number;
  mkPaidOut: number;
  mkOutstanding: number;
  mkCompletedSales: number;
  // Gaming pillar
  gmRegRevenue: number;
  gmOtherIncome: number;
  gmExpenses: number;
  gmPrizesPaid: number;
  // Analysis
  takeRatePct: number; // platform profit / gross volume
  avgOrderValue: number;
  pendingPayments: number; // paid registrations awaiting confirmation
  // Charts
  monthly: MoneyPoint[];
  revenueMix: Slice[];
  outflowMix: Slice[];
  // Feed
  recent: MoneyMove[];
  // Per-tournament (reused from the summary)
  tournaments: FinanceTournamentRow[];
};

function monthKey(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function getFinanceDashboard(months = 6): Promise<FinanceDashboard> {
  const supabase = await createClient();
  const role = await getCurrentRole();
  const isSuper = role.isSuperAdmin;

  // Base gaming summary (also gives per-tournament rows + scoped ids).
  const summary = await getFinanceSummary();

  // Which tournaments are in scope (for scoped admins we filter money to them).
  let scopeIds: string[] | null = null;
  try {
    let tq = supabase.from("tournaments").select("id");
    if (!isSuper) tq = tq.eq("assigned_admin_id", role.userId ?? "");
    const { data } = await tq;
    scopeIds = (data as any[] | null)?.map((t) => t.id) ?? [];
  } catch {
    scopeIds = [];
  }

  // --- Marketplace (super admin only) ---
  let orders: any[] = [];
  let payouts: any[] = [];
  if (isSuper) {
    try {
      const [{ data: o }, { data: p }] = await Promise.all([
        supabase.from("orders").select("price, platform_fee, total, status, created_at"),
        supabase.from("payouts").select("amount, created_at, reference"),
      ]);
      orders = (o as any[]) ?? [];
      payouts = (p as any[]) ?? [];
    } catch {
      orders = [];
      payouts = [];
    }
  }
  const completed = orders.filter((o) => o.status === "COMPLETED");
  const num = (v: any) => Number(v ?? 0);
  const sum = (rows: any[], k: string) => rows.reduce((s, r) => s + num(r[k]), 0);

  const mkGrossVolume = sum(completed, "total");
  const mkCommission = sum(completed, "platform_fee");
  const mkSellerEarnings = sum(completed, "price");
  const mkPaidOut = sum(payouts, "amount");
  const mkOutstanding = Math.max(0, mkSellerEarnings - mkPaidOut);

  // --- Detailed gaming rows for the trend + feed (scoped) ---
  let regs: any[] = [];
  let ledger: any[] = [];
  let claims: any[] = [];
  if (scopeIds && scopeIds.length > 0) {
    try {
      const [{ data: r }, { data: l }, { data: c }] = await Promise.all([
        supabase
          .from("tournament_registrations")
          .select("tournament_id, amount_paid, status, payment_status, created_at")
          .in("tournament_id", scopeIds),
        supabase
          .from("tournament_ledger")
          .select("tournament_id, direction, amount, category, description, created_at")
          .in("tournament_id", scopeIds),
        supabase
          .from("prize_claims")
          .select("tournament_id, amount, status, created_at")
          .in("tournament_id", scopeIds),
      ]);
      regs = (r as any[]) ?? [];
      ledger = (l as any[]) ?? [];
      claims = (c as any[]) ?? [];
    } catch {
      regs = [];
      ledger = [];
      claims = [];
    }
  }
  const confirmedPaidRegs = regs.filter((r) => r.status === "confirmed" && num(r.amount_paid) > 0);
  const pendingPayments = regs.filter(
    (r) => r.status === "pending" && (r.payment_status === "submitted" || r.payment_status === "pending")
  ).length;
  const paidClaims = claims.filter((c) => c.status === "paid");

  // --- Monthly trend (last N months) ---
  const monthLabels: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthLabels.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-NG", { month: "short" }),
    });
  }
  const monthly: MoneyPoint[] = monthLabels.map((m) => ({ label: m.label, revenue: 0, expenses: 0 }));
  const idx = new Map(monthLabels.map((m, i) => [m.key, i]));
  const addRev = (iso: string | null, amt: number) => {
    const k = monthKey(iso);
    const i = k ? idx.get(k) : undefined;
    if (i !== undefined) monthly[i].revenue += amt;
  };
  const addExp = (iso: string | null, amt: number) => {
    const k = monthKey(iso);
    const i = k ? idx.get(k) : undefined;
    if (i !== undefined) monthly[i].expenses += amt;
  };
  for (const o of completed) addRev(o.created_at, num(o.platform_fee));
  for (const r of confirmedPaidRegs) addRev(r.created_at, num(r.amount_paid));
  for (const l of ledger) (l.direction === "income" ? addRev : addExp)(l.created_at, num(l.amount));
  for (const c of paidClaims) addExp(c.created_at, num(c.amount));

  // --- Headline totals ---
  const totalRevenue = mkCommission + summary.regRevenue + summary.ledgerIncome;
  const totalExpenses = summary.expenses + summary.prizesPaid;
  const netProfit = totalRevenue - totalExpenses;
  const grossVolume = mkGrossVolume + summary.regRevenue;
  const takeRatePct = grossVolume > 0 ? (netProfit / grossVolume) * 100 : 0;
  const avgOrderValue = completed.length > 0 ? mkGrossVolume / completed.length : 0;

  // --- Composition slices ---
  const revenueMix: Slice[] = [
    { label: "Marketplace commission", value: mkCommission, color: "#3B82F6" },
    { label: "Registration fees", value: summary.regRevenue, color: "#22c55e" },
    { label: "Other income", value: summary.ledgerIncome, color: "#a855f7" },
  ].filter((s) => s.value > 0);
  const outflowMix: Slice[] = [
    { label: "Seller payouts", value: mkPaidOut, color: "#3B82F6" },
    { label: "Prize payouts", value: summary.prizesPaid, color: "#F5B301" },
    { label: "Expenses", value: summary.expenses, color: "#f87171" },
  ].filter((s) => s.value > 0);

  // --- Recent money movements (newest first) ---
  const recent: MoneyMove[] = [];
  for (const o of completed)
    recent.push({ kind: "Marketplace sale", detail: "Commission earned", amount: num(o.platform_fee), direction: "in", at: o.created_at });
  for (const p of payouts)
    recent.push({ kind: "Seller payout", detail: p.reference ? `Ref ${p.reference}` : "Paid to seller", amount: num(p.amount), direction: "out", at: p.created_at });
  for (const r of confirmedPaidRegs)
    recent.push({ kind: "Tournament entry", detail: "Registration fee", amount: num(r.amount_paid), direction: "in", at: r.created_at });
  for (const c of paidClaims)
    recent.push({ kind: "Prize payout", detail: "Paid to winner", amount: num(c.amount), direction: "out", at: c.created_at });
  for (const l of ledger)
    recent.push({
      kind: l.direction === "income" ? "Other income" : "Expense",
      detail: l.description || l.category || "Ledger entry",
      amount: num(l.amount),
      direction: l.direction === "income" ? "in" : "out",
      at: l.created_at,
    });
  recent.sort((a, b) => (b.at ? Date.parse(b.at) : 0) - (a.at ? Date.parse(a.at) : 0));

  return {
    scoped: !isSuper,
    totalRevenue,
    totalExpenses,
    netProfit,
    grossVolume,
    mkGrossVolume,
    mkCommission,
    mkSellerEarnings,
    mkPaidOut,
    mkOutstanding,
    mkCompletedSales: completed.length,
    gmRegRevenue: summary.regRevenue,
    gmOtherIncome: summary.ledgerIncome,
    gmExpenses: summary.expenses,
    gmPrizesPaid: summary.prizesPaid,
    takeRatePct,
    avgOrderValue,
    pendingPayments,
    monthly,
    revenueMix,
    outflowMix,
    recent: recent.slice(0, 12),
    tournaments: summary.tournaments,
  };
}

// =====================================================================
// ADMINS (spec §22/§23) — the admin team + their tournament assignments.
// Super-admin only page.
// =====================================================================
export type AdminRow = {
  id: string;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  isSuper: boolean;
  assigned: { id: string; name: string }[];
};

export async function getAdmins(): Promise<AdminRow[]> {
  const supabase = await createClient();
  try {
    const [{ data: admins }, { data: tours }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url, is_super_admin")
        .eq("role", "admin")
        .order("is_super_admin", { ascending: false })
        .order("display_name", { ascending: true }),
      supabase.from("tournaments").select("id, name, assigned_admin_id"),
    ]);
    const byAdmin: Record<string, { id: string; name: string }[]> = {};
    (tours as any[] ?? []).forEach((t) => {
      if (t.assigned_admin_id) (byAdmin[t.assigned_admin_id] ??= []).push({ id: t.id, name: t.name });
    });
    return (admins as any[] ?? []).map((a) => ({
      id: a.id,
      displayName: a.display_name,
      username: a.username,
      avatarUrl: a.avatar_url,
      isSuper: a.is_super_admin === true,
      assigned: byAdmin[a.id] ?? [],
    }));
  } catch {
    return [];
  }
}
