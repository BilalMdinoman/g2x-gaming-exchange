"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { effectiveStatus, type TournamentRow } from "@/lib/tournaments";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Register the current user for a tournament (spec §14).
//  • Server-side deadline enforcement (never trusts the client timer).
//  • Simultaneous-participation rule enforced (spec §7).
//  • Free  → confirmed immediately.
//  • Paid  → pending review; enters the admin verification workflow.
// Errors bounce back to the register page with ?error=… (server actions used
// directly as a <form action> must resolve to void).
export async function registerForTournament(formData: FormData): Promise<void> {
  const tournamentId = String(formData.get("tournament_id") ?? "");
  const paymentReference = String(formData.get("payment_reference") ?? "").trim();
  const receiptUrl = String(formData.get("receipt_url") ?? "").trim();
  // Player information collected on the registration form (spec §6).
  const gameUsername = String(formData.get("game_username") ?? "").trim();
  const teamName = String(formData.get("team_name") ?? "").trim();
  const realName = String(formData.get("real_name") ?? "").trim();
  const regCountry = String(formData.get("reg_country") ?? "").trim();
  const regState = String(formData.get("reg_state") ?? "").trim();
  if (!tournamentId) redirect("/arena");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/arena/${tournamentId}/register`);

  const { data: t } = await supabase.from("tournaments").select("*").eq("id", tournamentId).maybeSingle();
  if (!t) redirect("/arena");
  const tournament = t as TournamentRow;
  const slug = tournament.slug ?? tournament.id;
  const fail = (msg: string) => redirect(`/arena/${slug}/register?error=${encodeURIComponent(msg)}`);

  // Suspended players cannot join tournaments (mirrors the selling block).
  const { data: me } = await supabase.from("profiles").select("is_suspended").eq("id", user.id).maybeSingle();
  if (me?.is_suspended) {
    fail("Your account is suspended, so you can't join tournaments. Contact support to appeal.");
  }

  // Server-truth deadline check.
  const st = effectiveStatus(tournament);
  if (st !== "REGISTRATION_OPEN" && st !== "REGISTRATION_CLOSING_SOON") {
    fail("Registration is closed for this tournament.");
  }

  // Already registered?
  const { data: existing } = await supabase
    .from("tournament_registrations")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("player_id", user.id)
    .maybeSingle();
  if (existing) {
    const { data: reg } = await supabase
      .from("tournament_registrations")
      .select("status")
      .eq("id", existing.id)
      .maybeSingle();
    if (reg?.status === "confirmed") redirect(`/arena/${slug}/hub`);
    redirect(`/arena/${slug}`);
  }

  // Simultaneous-participation rule (spec §7).
  if (!tournament.allow_simultaneous) {
    const { data: others } = await supabase
      .from("tournament_registrations")
      .select("id, tournament:tournaments!inner(status, allow_simultaneous)")
      .eq("player_id", user.id)
      .in("status", ["pending", "confirmed"]);
    const clash = (others ?? []).some((r: any) => {
      const other = r.tournament;
      return (
        other &&
        other.allow_simultaneous === false &&
        ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE"].includes(other.status)
      );
    });
    if (clash) {
      fail("You're already registered in another active tournament that doesn't allow simultaneous participation.");
    }
  }

  const isPaid = (tournament.registration_fee ?? 0) > 0;

  const { error } = await supabase.from("tournament_registrations").insert({
    tournament_id: tournamentId,
    player_id: user.id,
    registration_fee: tournament.registration_fee ?? 0,
    amount_paid: 0,
    game_username: gameUsername || null,
    team_name: teamName || null,
    real_name: realName || null,
    reg_country: regCountry || null,
    reg_state: regState || null,
    payment_reference: isPaid ? paymentReference || null : null,
    receipt_url: isPaid ? receiptUrl || null : null,
    payment_date: isPaid ? new Date().toISOString() : null,
    payment_status: isPaid ? (receiptUrl ? "submitted" : "pending") : "none",
    status: isPaid ? "pending" : "confirmed",
  });
  if (error) fail(error.message);

  revalidatePath(`/arena/${slug}`);
  revalidatePath(`/arena/${slug}/hub`);
  // Free tournaments confirm instantly → send players straight into the private hub.
  if (!isPaid) redirect(`/arena/${slug}/hub`);
  redirect(`/arena/${slug}`);
}
