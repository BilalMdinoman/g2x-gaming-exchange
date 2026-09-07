import { createClient } from "@/lib/supabase/server";
import { isOnline } from "@/lib/presence";

// Shape the UI components consume (seller + game embedded).
export type MediaItem = { url: string; type: "image" | "video" };

export type ListingView = {
  id: string;
  gameSlug: string;
  title: string;
  price: number;
  platform: string | null;
  verified: boolean;
  featured: boolean;
  status: string;
  attributes: Record<string, string | number>;
  description: string | null;
  createdAt: string;
  media: MediaItem[];
  seller: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    rating: number;
    completedTransactions: number;
    verified: boolean;
    suspended: boolean;
    joinedAt: string | null;
    online: boolean;
  };
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapListing(row: any): ListingView {
  const seller = row.seller ?? {};
  const completed = seller.completed_transactions ?? 0;
  const media: MediaItem[] = (row.media ?? [])
    .slice()
    .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((m: any) => ({
      url: m.url,
      type: m.media_type === "video" ? "video" : "image",
    }));
  return {
    id: row.id,
    gameSlug: row.game_slug,
    title: row.title,
    price: row.price,
    platform: row.platform,
    verified: row.verified,
    featured: row.featured,
    status: row.status,
    attributes: (row.attributes ?? {}) as Record<string, string | number>,
    description: row.description,
    createdAt: row.created_at,
    media,
    seller: {
      id: seller.id,
      displayName: seller.display_name ?? "Seller",
      avatarUrl: seller.avatar_url ?? null,
      rating: Number(seller.rating ?? 0),
      completedTransactions: completed,
      verified: completed >= 10,
      suspended: seller.is_suspended ?? false,
      joinedAt: seller.created_at ?? null,
      online: isOnline(seller.last_seen_at),
    },
  };
}

// Map a set of raw listing rows (typed loosely because of the fallback) into
// the strongly-typed ListingView[] the UI consumes.
function mapListings(rows: any): ListingView[] {
  return (rows ?? []).map(mapListing);
}

const SELLER_FIELDS_BASE =
  "id, display_name, avatar_url, rating, completed_transactions, is_suspended, created_at";
const SELLER_SELECT = `seller:profiles!listings_seller_id_fkey(${SELLER_FIELDS_BASE}, last_seen_at)`;
const SELLER_SELECT_BASE = `seller:profiles!listings_seller_id_fkey(${SELLER_FIELDS_BASE})`;
const MEDIA_SELECT = "media:listing_images(url, media_type, sort_order)";
const LISTING_SELECT = `*, ${SELLER_SELECT}, ${MEDIA_SELECT}`;
// Same query without the presence column — used automatically as a fallback
// when migration 0015 (last_seen_at) hasn't been applied yet, so a pending
// migration can never blank the marketplace.
const LISTING_SELECT_BASE = `*, ${SELLER_SELECT_BASE}, ${MEDIA_SELECT}`;

type QueryResult = { data: any; error: { message?: string } | null };

async function withPresenceFallback(
  run: (select: string) => PromiseLike<QueryResult>
): Promise<QueryResult> {
  const res = await run(LISTING_SELECT);
  if (res.error && String(res.error.message ?? "").includes("last_seen_at")) {
    return run(LISTING_SELECT_BASE);
  }
  return res;
}

export async function getListings(opts: {
  game?: string;
  q?: string;
  onlineOnly?: boolean;
} = {}): Promise<ListingView[]> {
  const supabase = await createClient();
  const { data, error } = await withPresenceFallback((select) => {
    let query = supabase
      .from("listings")
      .select(select)
      .in("status", ["APPROVED", "ACTIVE", "SOLD"])
      .order("created_at", { ascending: false });
    if (opts.game && opts.game !== "all") query = query.eq("game_slug", opts.game);
    if (opts.q) query = query.ilike("title", `%${opts.q}%`);
    return query;
  });
  if (error || !data) return [];
  // Hide listings from suspended sellers so they can't keep trading.
  // The Online Sellers filter narrows to sellers active right now; ranking is
  // otherwise unchanged (still newest-first).
  return mapListings(data)
    .filter((l) => !l.seller.suspended)
    .filter((l) => (opts.onlineOnly ? l.seller.online : true));
}

export async function getFeaturedListings(): Promise<ListingView[]> {
  const supabase = await createClient();
  const { data, error } = await withPresenceFallback((select) =>
    supabase
      .from("listings")
      .select(select)
      .eq("featured", true)
      .in("status", ["APPROVED", "ACTIVE", "SOLD"])
      .order("created_at", { ascending: false })
      .limit(6)
  );
  if (error || !data) return [];
  return mapListings(data).filter((l) => !l.seller.suspended);
}

export async function getListingById(id: string): Promise<ListingView | null> {
  const supabase = await createClient();
  const { data, error } = await withPresenceFallback((select) =>
    supabase.from("listings").select(select).eq("id", id).maybeSingle()
  );
  if (error || !data) return null;
  return mapListing(data);
}

// ---- current user's own data ----

export async function getMyListings(): Promise<ListingView[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await withPresenceFallback((select) =>
    supabase
      .from("listings")
      .select(select)
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false })
  );
  return mapListings(data);
}

export async function getMyFavorites(): Promise<ListingView[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await withPresenceFallback((select) =>
    supabase
      .from("favorites")
      .select(`listing:listings(${select})`)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
  );
  return (data ?? [])
    .map((r: any) => (r.listing ? mapListing(r.listing) : null))
    .filter((x: ListingView | null): x is ListingView => x !== null);
}

export async function isFavorited(listingId: string): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from("favorites")
    .select("listing_id")
    .eq("user_id", user.id)
    .eq("listing_id", listingId)
    .maybeSingle();
  return !!data;
}

// Raw listing owned by the current user (for the edit form).
export async function getMyListingRaw(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("listings")
    .select("id, seller_id, game_slug, title, price, platform, description, attributes, status")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.seller_id !== user.id) return null;
  return data;
}

export async function getMyProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  return data ? { ...data, email: user.email } : null;
}

export async function getDashboardCounts() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return {
      activeListings: 0,
      favorites: 0,
      myListings: 0,
      totalSales: 0,
      totalEarnings: 0,
      completedOrders: 0,
    };

  const [activeListings, favorites, myListings, completedSales, completedBuys] =
    await Promise.all([
      supabase
        .from("listings")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", user.id)
        .in("status", ["APPROVED", "ACTIVE"]),
      supabase
        .from("favorites")
        .select("listing_id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase
        .from("listings")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", user.id),
      // completed SALES (as seller) — rows so we can sum earnings
      supabase
        .from("orders")
        .select("price")
        .eq("seller_id", user.id)
        .eq("status", "COMPLETED"),
      // completed PURCHASES (as buyer)
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("buyer_id", user.id)
        .eq("status", "COMPLETED"),
    ]);

  const sales = completedSales.data ?? [];
  const totalEarnings = sales.reduce(
    (sum: number, r: { price: number }) => sum + (r.price ?? 0),
    0
  );

  return {
    activeListings: activeListings.count ?? 0,
    favorites: favorites.count ?? 0,
    myListings: myListings.count ?? 0,
    totalSales: sales.length,
    totalEarnings,
    completedOrders: completedBuys.count ?? 0,
  };
}

// Public seller profile + their active listings (for the profile page).
export async function getPublicProfile(id: string) {
  const supabase = await createClient();
  const BASE = "id, display_name, username, avatar_url, bio, country, rating, review_count, completed_transactions, is_suspended, suspension_reason, created_at";
  let profile: any = null;
  {
    // Prefer the selling bio; fall back if 0028 isn't applied yet.
    const full = await supabase.from("profiles").select(`${BASE}, seller_bio`).eq("id", id).maybeSingle();
    if (full.error && /column|does not exist|schema cache/i.test(full.error.message)) {
      const base = await supabase.from("profiles").select(BASE).eq("id", id).maybeSingle();
      profile = base.data;
    } else {
      profile = full.data;
    }
  }
  if (!profile) return null;

  const { data: listings } = await withPresenceFallback((select) =>
    supabase
      .from("listings")
      .select(select)
      .eq("seller_id", id)
      .in("status", ["APPROVED", "ACTIVE", "SOLD"])
      .order("created_at", { ascending: false })
  );

  return {
    profile,
    listings: mapListings(listings),
  };
}
