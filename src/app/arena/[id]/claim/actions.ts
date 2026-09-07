"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ClaimState = { ok: boolean; error?: string };

// A verified winner submits their payout details (spec §18). Eligibility and
// the prize amount are recomputed inside claim_prize() (SECURITY DEFINER) from
// the final standings — the client is never trusted for the amount.
export async function claimPrize(_prev: ClaimState, formData: FormData): Promise<ClaimState> {
  const tid = String(formData.get("tournament_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const accountName = String(formData.get("account_name") ?? "");
  const bankName = String(formData.get("bank_name") ?? "");
  const accountNumber = String(formData.get("account_number") ?? "");
  const phone = String(formData.get("phone") ?? "");

  if (!tid) return { ok: false, error: "Missing tournament" };
  if (!accountName.trim() || !bankName.trim() || !accountNumber.trim()) {
    return { ok: false, error: "Enter your account name, bank and account number" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_prize", {
    p_tid: tid,
    p_account_name: accountName,
    p_bank_name: bankName,
    p_account_number: accountNumber,
    p_phone: phone,
  });
  if (error) return { ok: false, error: error.message };

  if (slug) revalidatePath(`/arena/${slug}/claim`);
  return { ok: true };
}
