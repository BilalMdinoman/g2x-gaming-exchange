import { createClient } from "@/lib/supabase/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type DisputeMessage = {
  id: string;
  authorId: string | null;
  authorName: string | null;
  body: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  createdAt: string;
};

export type DisputeView = {
  id: string;
  orderId: string;
  reason: string | null;
  status: "OPEN" | "RESOLVED_REFUND" | "RESOLVED_RELEASE";
  openedBy: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  messages: DisputeMessage[];
};

// Full dispute (with thread) for a single order. null if none.
// Messages and author names are fetched in separate, simple queries so the
// thread never depends on a fragile embedded foreign-key relationship.
export async function getDispute(orderId: string): Promise<DisputeView | null> {
  const supabase = await createClient();
  const { data: d } = await supabase
    .from("disputes")
    .select("*")
    .eq("order_id", orderId)
    .maybeSingle();
  if (!d) return null;

  const { data: rows } = await supabase
    .from("dispute_messages")
    .select("id,author_id,body,attachment_url,attachment_type,created_at")
    .eq("dispute_id", d.id)
    .order("created_at", { ascending: true });

  const authorIds = Array.from(
    new Set((rows ?? []).map((r: any) => r.author_id).filter(Boolean))
  );
  const names = new Map<string, string>();
  if (authorIds.length) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id,display_name")
      .in("id", authorIds);
    for (const p of profs ?? []) names.set(p.id, p.display_name);
  }

  return {
    id: d.id,
    orderId: d.order_id,
    reason: d.reason,
    status: d.status,
    openedBy: d.opened_by,
    resolutionNote: d.resolution_note,
    resolvedAt: d.resolved_at,
    createdAt: d.created_at,
    messages: (rows ?? []).map((r: any) => ({
      id: r.id,
      authorId: r.author_id,
      authorName: r.author_id ? names.get(r.author_id) ?? null : null,
      body: r.body,
      attachmentUrl: r.attachment_url ?? null,
      attachmentType: r.attachment_type ?? null,
      createdAt: r.created_at,
    })),
  };
}

// Open disputes for the admin queue, newest first, with the order + names.
export async function getOpenDisputes() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("disputes")
    .select(
      `*, order:orders(id,total,status,listing:listings(id,title,game_slug),
        buyer:profiles!orders_buyer_id_fkey(display_name),
        seller:profiles!orders_seller_id_fkey(display_name))`
    )
    .eq("status", "OPEN")
    .order("created_at", { ascending: true });
  return (data ?? []).map((row: any) => ({
    id: row.id as string,
    orderId: row.order_id as string,
    reason: row.reason as string | null,
    createdAt: row.created_at as string,
    total: row.order?.total as number | undefined,
    listingTitle: row.order?.listing?.title as string | undefined,
    gameSlug: row.order?.listing?.game_slug as string | undefined,
    buyerName: row.order?.buyer?.display_name as string | undefined,
    sellerName: row.order?.seller?.display_name as string | undefined,
  }));
}
