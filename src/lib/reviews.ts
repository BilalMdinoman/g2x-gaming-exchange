import { createClient } from "@/lib/supabase/server";

export type ReviewView = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewerName: string;
  reviewerAvatar: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapReview(r: any): ReviewView {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.created_at,
    reviewerName: r.reviewer?.display_name ?? "Buyer",
    reviewerAvatar: r.reviewer?.avatar_url ?? null,
  };
}

// All reviews for a seller (newest first) — public.
export async function getSellerReviews(sellerId: string): Promise<ReviewView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(
      "id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(display_name, avatar_url)"
    )
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(mapReview);
}

// The review left on a specific order (or null if none yet).
export async function getOrderReview(orderId: string): Promise<ReviewView | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(
      "id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(display_name, avatar_url)"
    )
    .eq("order_id", orderId)
    .maybeSingle();
  return data ? mapReview(data) : null;
}
