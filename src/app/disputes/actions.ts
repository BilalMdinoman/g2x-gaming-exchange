"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function humanize(msg: string): string {
  const known = [
    "Order not found",
    "Not your order",
    "Not allowed to post here",
    "No dispute on this order",
    "This dispute is already resolved",
    "Message cannot be empty",
    "Order is not in dispute",
    "Invalid resolution",
    "Admin only",
  ];
  for (const k of known) if (msg.includes(k)) return k + ".";
  return "Something went wrong. Please try again.";
}

export async function addDisputeMessage(
  orderId: string,
  body: string,
  attachmentUrl: string | null = null,
  attachmentType: string | null = null
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_dispute_message", {
    p_order_id: orderId,
    p_body: body,
    p_attachment_url: attachmentUrl,
    p_attachment_type: attachmentType,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath("/admin/disputes");
  return {};
}

export async function resolveDispute(
  orderId: string,
  outcome: "REFUND" | "RELEASE",
  note: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_dispute", {
    p_order_id: orderId,
    p_outcome: outcome,
    p_note: note,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath("/admin/disputes");
  revalidatePath("/admin");
  return {};
}
