"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function humanize(msg: string): string {
  // Postgres RAISE messages come through fairly clean; surface known ones.
  const known = [
    "You cannot buy your own listing",
    "Listing is not available",
    "Listing not found",
    "Order not found",
    "Not your order",
    "Payment cannot be submitted at this stage",
    "Order is not awaiting verification",
    "This order can no longer be cancelled",
    "Only the seller can deliver",
    "Order is not ready for delivery",
    "Delivery details are required",
    "Order is not awaiting your confirmation",
    "You can only report a problem after delivery",
    "Admin only",
  ];
  for (const k of known) if (msg.includes(k)) return k + ".";
  return "Something went wrong. Please try again.";
}

export async function placeOrder(
  listingId: string
): Promise<{ orderId?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", {
    p_listing_id: listingId,
  });
  if (error) return { error: humanize(error.message) };
  return { orderId: data as string };
}

export async function submitPaymentProof(input: {
  orderId: string;
  reference: string;
  amount: number;
  note: string;
  screenshotUrl: string | null;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment_proof", {
    p_order_id: input.orderId,
    p_reference: input.reference,
    p_amount: input.amount,
    p_note: input.note,
    p_screenshot_url: input.screenshotUrl,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${input.orderId}`);
  return {};
}

export async function confirmPayment(orderId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_payment", { p_order_id: orderId });
  if (error) return { error: humanize(error.message) };
  revalidatePath("/admin/payments");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function rejectPayment(
  orderId: string,
  reason: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_payment", {
    p_order_id: orderId,
    p_reason: reason,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath("/admin/payments");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function cancelOrder(orderId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", { p_order_id: orderId });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function deliverAccount(
  orderId: string,
  content: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("deliver_account", {
    p_order_id: orderId,
    p_content: content,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function confirmReceipt(orderId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_receipt", { p_order_id: orderId });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}

export async function reportProblem(
  orderId: string,
  reason: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_problem", {
    p_order_id: orderId,
    p_reason: reason,
  });
  if (error) return { error: humanize(error.message) };
  revalidatePath(`/dashboard/orders/${orderId}`);
  return {};
}
