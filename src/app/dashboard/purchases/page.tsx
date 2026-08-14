import Link from "next/link";
import { getMyOrders } from "@/lib/orders";
import { statusMeta } from "@/lib/orderStatus";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";
import { ListingThumb } from "@/components/ListingThumb";
import { DashboardHeader, EmptyState } from "@/components/DashboardHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Purchases" };

export default async function PurchasesPage() {
  const orders = await getMyOrders();

  return (
    <div className="bg-surface min-h-[70vh]">
      <DashboardHeader
        title="My Purchases"
        subtitle="Accounts you've bought and the status of each order."
      />
      <div className="container-content py-8">
        {orders.length === 0 ? (
          <EmptyState
            icon="bag"
            title="No purchases yet"
            body="When you buy an account, your order and its progress will show here."
            ctaHref="/marketplace"
            ctaLabel="Browse marketplace"
          />
        ) : (
          <div className="space-y-3">
            {orders.map((o) => {
              const meta = statusMeta(o.status);
              const game = getGame(o.listing?.gameSlug ?? "");
              return (
                <Link
                  key={o.id}
                  href={`/dashboard/orders/${o.id}`}
                  className="card flex items-center gap-4 p-3 transition hover:shadow-card-hover sm:p-4"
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
                    <p className="text-xs text-slate-500">{o.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-navy">{formatNaira(o.total)}</p>
                    <span className="text-xs font-semibold text-brand">View →</span>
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
