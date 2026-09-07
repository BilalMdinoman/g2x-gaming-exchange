import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Prize-claim data layer (spec §17-19). Everything is real: eligibility is
// computed server-side from the final standings + the tournament's prize
// breakdown, and claims/payouts live in the prize_claims table (0020).

export type MyPrize = {
  position: number;
  amount: number;
  label: string;
  claimId: string | null;
  claimStatus: string | null; // pending | paid | rejected | null (not yet claimed)
} | null;

// The caller's eligible prize for a COMPLETED tournament (null if none).
export async function getMyPrize(tid: string): Promise<MyPrize> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_prize", { p_tid: tid });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  const r = data[0] as any;
  return {
    position: r.position,
    amount: r.amount,
    label: r.label,
    claimId: r.claim_id ?? null,
    claimStatus: r.claim_status ?? null,
  };
}

export type PrizeClaim = {
  id: string;
  tournamentId: string;
  tournamentName: string;
  slug: string | null;
  playerId: string;
  playerName: string;
  username: string | null;
  avatarUrl: string | null;
  position: number;
  amount: number;
  accountName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  phone: string | null;
  status: string;
  reference: string | null;
  proofUrl: string | null;
  note: string | null;
  paidAt: string | null;
  createdAt: string;
};

function mapClaim(c: any): PrizeClaim {
  return {
    id: c.id,
    tournamentId: c.tournament_id,
    tournamentName: c.tournament?.name ?? "Tournament",
    slug: c.tournament?.slug ?? null,
    playerId: c.player_id,
    playerName: c.player?.display_name ?? c.player?.username ?? "Player",
    username: c.player?.username ?? null,
    avatarUrl: c.player?.avatar_url ?? null,
    position: c.position,
    amount: c.amount,
    accountName: c.account_name ?? null,
    bankName: c.bank_name ?? null,
    accountNumber: c.account_number ?? null,
    phone: c.phone ?? null,
    status: c.status,
    reference: c.reference ?? null,
    proofUrl: c.proof_url ?? null,
    note: c.note ?? null,
    paidAt: c.paid_at ?? null,
    createdAt: c.created_at,
  };
}

const CLAIM_SELECT =
  "*, tournament:tournaments!prize_claims_tournament_id_fkey(name, slug), player:profiles!prize_claims_player_id_fkey(display_name, username, avatar_url)";

// The caller's own claim row for a tournament (bank details, reference, status).
export async function getMyClaim(tid: string, userId: string): Promise<PrizeClaim | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prize_claims")
    .select(CLAIM_SELECT)
    .eq("tournament_id", tid)
    .eq("player_id", userId)
    .maybeSingle();
  return data ? mapClaim(data) : null;
}

// All claims across tournaments the current admin manages (RLS scopes this:
// super admin sees all, a scoped admin sees only their assigned tournaments).
export async function getManagedPrizeClaims(): Promise<PrizeClaim[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prize_claims")
    .select(CLAIM_SELECT)
    .order("created_at", { ascending: false });
  return (data as any[] ?? []).map(mapClaim);
}
