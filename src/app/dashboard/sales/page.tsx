import Link from "next/link";
import { getMySales } from "@/lib/orders";
import { statusMeta } from "@/lib/orderStatus";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";
import { ListingThumb } from "@/components/ListingThumb";
import { DashboardHeader, EmptyState } from "@/components/DashboardHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Sales" };

export default async function SalesPage() {
  const sales = await getMySales();

  return (
    <div className="bg-surface min-h-[70vh]">
      <DashboardHeader
        title="My Sales"
        subtitle="Orders for your listings. Deliver promptly once payment is confirmed."
      />
      <div className="container-content py-8">
        {sales.length === 0 ? (
          <EmptyState
            icon="coin"
            title="No sales yet"
            body="When a buyer purchases one of your listings, the sale will appear here."
            ctaHref="/sell"
            ctaLabel="List an account"
          />
        ) : (
          <div className="space-y-3">
            {sales.map((o) => {
              const meta = statusMeta(o.status);
              const game = getGame(o.listing?.gameSlug ?? "");
              const needsDelivery = o.status === "AWAITING_SELLER_DELIVERY";
              return (
                <Link
                  key={o.id}
                  href={`/dashboard/orders/${o.id}`}
                  className={`card flex items-center gap-4 p-3 transition hover:shadow-card-hover sm:p-4 ${
                    needsDelivery ? "ring-2 ring-brand/40" : ""
                  }`}
                >
                  <ListingThumb
                    gameSlug={o.listing?.gameSlug ?? ""}
                    seed={o.listingId}
                    imageUrl={o.listing?.coverUrl}
                    alt={o.listing?.title ?? ""}
                    className="h-16 w-20 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="badge-muted">{game?.name}</span>
                      <span className={meta.cls}>{meta.label}</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-navy">
                      {o.listing?.title ?? "Listing"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {o.id} · buyer {o.buyerName ?? "N/A"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-navy">{formatNaira(o.price)}</p>
                    {needsDelivery ? (
                      <span className="text-xs font-semibold text-brand">Deliver now →</span>
                    ) : (
                      <span className="text-xs font-semibold text-brand">View →</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
