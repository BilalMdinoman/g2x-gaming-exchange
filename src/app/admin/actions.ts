"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function assertAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, ok: false as const };
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return { supabase, ok: data?.role === "admin" };
}

export async function approveListing(id: string): Promise<{ error?: string }> {
  const { supabase, ok } = await assertAdmin();
  if (!ok) return { error: "Admin only." };
  const { error } = await supabase
    .from("listings")
    .update({ status: "ACTIVE" })
    .eq("id", id);
  if (error) return { error: "Could not approve the listing." };
  revalidatePath("/admin/listings");
  return {};
}

export async function rejectListing(
  id: string,
  reason: string
): Promise<{ error?: string }> {
  const { supabase, ok } = await assertAdmin();
  if (!ok) return { error: "Admin only." };
  const { error } = await supabase
    .from("listings")
    .update({ status: "REJECTED", rejection_reason: reason || null })
    .eq("id", id);
  if (error) return { error: "Could not reject the listing." };
  revalidatePath("/admin/listings");
  return {};
}

export async function recordPayout(input: {
  sellerId: string;
  amount: number;
  reference: string;
  proofUrl?: string | null;
}): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_payout", {
    p_seller_id: input.sellerId,
    p_amount: Math.round(input.amount),
    p_reference: input.reference,
    p_proof_url: input.proofUrl ?? null,
  });
  if (error) {
    if (error.message.includes("Amount must be")) return { error: "Enter a valid amount." };
    if (error.message.includes("Admin only")) return { error: "Admin only." };
    return { error: "Could not record the payout." };
  }
  revalidatePath("/admin/payouts");
  return { ok: true };
}

export async function setUserSuspended(input: {
  userId: string;
  suspended: boolean;
  reason?: string;
}): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_suspended", {
    p_user_id: input.userId,
    p_suspended: input.suspended,
    p_reason: input.reason ?? null,
  });
  if (error) {
    if (error.message.includes("Admin only")) return { error: "Admin only." };
    return { error: "Could not update the user." };
  }
  revalidatePath(`/seller/${input.userId}`);
  return { ok: true };
}

export async function updateSettings(input: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  paymentInstructions: string;
  commissionPercentage: number;
  commissionFlat: number;
  buyerProtectionHours: number;
}): Promise<{ error?: string; ok?: boolean }> {
  const { supabase, ok } = await assertAdmin();
  if (!ok) return { error: "Admin only." };
  const { error } = await supabase
    .from("platform_settings")
    .update({
      bank_name: input.bankName,
      account_name: input.accountName,
      account_number: input.accountNumber,
      payment_instructions: input.paymentInstructions,
      commission_percentage: input.commissionPercentage,
      commission_flat: input.commissionFlat,
      buyer_protection_hours: Math.max(0, Math.round(input.buyerProtectionHours)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) return { error: "Could not save settings." };
  revalidatePath("/admin/settings");
  return { ok: true };
}
