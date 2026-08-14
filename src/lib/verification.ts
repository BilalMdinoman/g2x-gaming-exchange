import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type VerificationKind = "LOGIN_CODE" | "ACCOUNT_CHANGE";
export type VerificationState = "REQUESTED" | "SELLER_RESPONDED" | "COMPLETED";

export type VerificationRequest = {
  id: string;
  kind: VerificationKind;
  state: VerificationState;
  buyerNote: string | null;
  sellerResponse: string | null;
  createdAt: string;
  respondedAt: string | null;
  completedAt: string | null;
};

export const KIND_LABEL: Record<VerificationKind, string> = {
  LOGIN_CODE: "Login verification code",
  ACCOUNT_CHANGE: "Account-change verification",
};

export const STATE_LABEL: Record<VerificationState, string> = {
  REQUESTED: "Waiting for seller",
  SELLER_RESPONDED: "Seller responded",
  COMPLETED: "Completed",
};

function map(row: any): VerificationRequest {
  return {
    id: row.id,
    kind: row.kind,
    state: row.state,
    buyerNote: row.buyer_note,
    sellerResponse: row.seller_response,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
    completedAt: row.completed_at,
  };
}

// All verification requests for an order (oldest first). RLS restricts this to
// the order's buyer, seller and admins.
export async function getVerifications(
  orderId: string
): Promise<VerificationRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("verification_requests")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
  return (data ?? []).map(map);
}
