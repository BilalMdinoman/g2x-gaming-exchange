"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Manager marks a winner's prize claim as paid (with reference + optional
// receipt). Authorisation is enforced inside mark_prize_paid() via
// can_manage_tournament() — super admin OR the tournament's assigned admin.
export async function markPrizePaid(input: {
  claimId: string;
  reference: string;
  proofUrl: string | null;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_prize_paid", {
    p_claim_id: input.claimId,
    p_reference: input.reference,
    p_proof_url: input.proofUrl,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/prizes");
  return {};
}

export async function rejectPrizeClaim(input: {
  claimId: string;
  note: string;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_prize_claim", {
    p_claim_id: input.claimId,
    p_note: input.note,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/prizes");
  return {};
}
