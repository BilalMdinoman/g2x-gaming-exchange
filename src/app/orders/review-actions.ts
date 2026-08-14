"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function submitReview(
  orderId: string,
  rating: number,
  comment: string
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", {
    p_order_id: orderId,
    p_rating: Math.round(rating),
    p_comment: comment,
  });
  if (error) {
    if (error.message.includes("Rating must be")) return { error: "Please choose 1 to 5 stars." };
    if (error.message.includes("already reviewed")) return { error: "You already reviewed this order." };
    if (error.message.includes("completed order")) return { error: "You can only review a completed order." };
    if (error.message.includes("Only the buyer")) return { error: "Only the buyer can review this order." };
    return { error: "Could not submit your review. Please try again." };
  }
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { ok: true };
}
