import type { MetadataRoute } from "next";
import { getListings } from "@/lib/queries";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://g2x-gaming-exchang.netlify.app";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static, publicly indexable pages.
  const staticPaths = [
    "",
    "/marketplace",
    "/sell",
    "/how-it-works",
    "/community",
    "/support",
    "/rules",
    "/terms",
    "/privacy",
    "/login",
    "/signup",
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: new Date(),
    changeFrequency: p === "/marketplace" ? "hourly" : "weekly",
    priority: p === "" ? 1 : 0.7,
  }));

  // Live listing pages, so individual accounts get indexed.
  let listingEntries: MetadataRoute.Sitemap = [];
  try {
    const listings = await getListings();
    listingEntries = listings.map((l) => ({
      url: `${SITE_URL}/listing/${l.id}`,
      lastModified: new Date(l.createdAt),
      changeFrequency: "daily",
      priority: 0.6,
    }));
  } catch {
    // If the DB isn't reachable at build time, just ship the static map.
  }

  return [...staticEntries, ...listingEntries];
}
