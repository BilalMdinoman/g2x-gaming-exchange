import Link from "next/link";
import { getMyListings } from "@/lib/queries";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";
import { ListingThumb } from "@/components/ListingThumb";
import { StatusBadge } from "@/components/StatusBadge";
import { ListingRowActions } from "@/components/ListingRowActions";
import { DashboardHeader, EmptyState } from "@/components/DashboardHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Listings" };

export default async function MyListingsPage() {
  const listings = await getMyListings();

  return (
    <div className="bg-surface min-h-[70vh]">
      <DashboardHeader
        title="My Listings"
        subtitle="Accounts you've listed for sale, and their review status."
      />
      <div className="container-content py-8">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            {listings.length} listing{listings.length === 1 ? "" : "s"}
          </p>
          <Link href="/sell" className="btn-primary px-5 py-2.5 text-sm">
            + New listing
          </Link>
        </div>

        {listings.length === 0 ? (
          <EmptyState
            icon="tag"
            title="No listings yet"
            body="List your first account and it'll appear here with its review status."
            ctaHref="/sell"
            ctaLabel="Sell an account"
          />
        ) : (
          <div className="space-y-3">
            {listings.map((l) => {
              const game = getGame(l.gameSlug);
              const cover = l.media.find((m) => m.type === "image");
              return (
                <div key={l.id} className="card flex items-center gap-4 p-3 sm:p-4">
                  <ListingThumb
                    gameSlug={l.gameSlug}
                    seed={l.id}
                    imageUrl={cover?.url}
                    alt={l.title}
                    className="h-16 w-20 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="badge-muted">{game?.name}</span>
                      <StatusBadge status={l.status} />
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-navy">
                      {l.title}
                    </p>
                    <p className="text-xs text-slate-500">{l.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-navy">{formatNaira(l.price)}</p>
                    <ListingRowActions id={l.id} status={l.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
