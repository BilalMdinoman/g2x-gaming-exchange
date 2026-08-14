"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { VerificationKind } from "@/lib/verification";

function humanize(msg: string): string {
  const known = [
    "Order not found",
    "Not your order",
    "Handover is not active for this order",
    "A request of this type is already open",
    "Request the login verification code first",
    "A response is required",
    "Request not found",
    "Only the seller can respond",
    "This request is already completed",
  ];
  for (const k of known) if (msg.includes(k)) return k + ".";
  return "Something went wrong. Please try again.";
}

export async function requestVerification(
  orderId: string,
  kind: VerificationKind,
  note: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_verification", {
    p_order_id: orderId,
    p_kind: kind,
    p_note: note,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function respondVerification(
  requestId: string,
  orderId: string,
  response: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_verification", {
    p_request_id: requestId,
    p_response: response,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function completeVerification(
  requestId: string,
  orderId: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_verification", {
    p_request_id: requestId,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}
