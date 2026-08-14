import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type OrderView = {
  id: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  price: number;
  platformFee: number;
  total: number;
  status: string;
  createdAt: string;
  listing: { id: string; title: string; gameSlug: string; coverUrl: string | null } | null;
  buyerName?: string;
  sellerName?: string;
  events?: { from_status: string | null; to_status: string; note: string | null; created_at: string }[];
  proofs?: {
    reference: string | null;
    amount: number | null;
    note: string | null;
    screenshot_url: string | null;
    created_at: string;
  }[];
};

function mapOrder(row: any): OrderView {
  return {
    id: row.id,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    listingId: row.listing_id,
    price: row.price,
    platformFee: row.platform_fee,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
    listing: row.listing
      ? {
          id: row.listing.id,
          title: row.listing.title,
          gameSlug: row.listing.game_slug,
          coverUrl:
            (row.listing.media ?? [])
              .slice()
              .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
              .find((m: any) => m.media_type !== "video")?.url ?? null,
        }
      : null,
    buyerName: row.buyer?.display_name,
    sellerName: row.seller?.display_name,
    events: (row.events ?? []).slice().sort(
      (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    ),
    proofs: (row.proofs ?? []).slice().sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ),
  };
}

export async function getPlatformSettings() {
  const supabase = await createClient();
  const { data } = await supabase.from("platform_settings").select("*").eq("id", 1).maybeSingle();
  return data;
}

export async function getMyOrders(): Promise<OrderView[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("orders")
    .select("*, listing:listings(id,title,game_slug,media:listing_images(url,media_type,sort_order))")
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false });
  return (data ?? []).map(mapOrder);
}

export async function getMySales(): Promise<OrderView[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("orders")
    .select("*, listing:listings(id,title,game_slug,media:listing_images(url,media_type,sort_order)), buyer:profiles!orders_buyer_id_fkey(display_name)")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });
  return (data ?? []).map(mapOrder);
}

export async function getOrder(id: string): Promise<OrderView | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      `*, listing:listings(id,title,game_slug),
       buyer:profiles!orders_buyer_id_fkey(display_name),
       seller:profiles!orders_seller_id_fkey(display_name),
       events:order_events(from_status,to_status,note,created_at),
       proofs:payment_proofs(reference,amount,note,screenshot_url,created_at)`
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return mapOrder(data);
}

export async function getOrdersToVerify(): Promise<OrderView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      `*, listing:listings(id,title,game_slug),
       buyer:profiles!orders_buyer_id_fkey(display_name),
       proofs:payment_proofs(reference,amount,note,screenshot_url,created_at)`
    )
    .eq("status", "PAYMENT_UNDER_REVIEW")
    .order("created_at", { ascending: true });
  return (data ?? []).map(mapOrder);
}

export async function getDelivery(orderId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("deliveries")
    .select("content, delivered_at, received_at")
    .eq("order_id", orderId)
    .maybeSingle();
  return data;
}

// Create a short-lived signed URL for a private payment-proof screenshot.
export async function signProofUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("payment-proofs")
    .createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
