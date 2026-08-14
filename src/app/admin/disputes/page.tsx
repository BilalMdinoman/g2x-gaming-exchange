import { Icon } from "@/components/Icon";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getOpenDisputes } from "@/lib/disputes";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Disputes · Admin" };

export default async function AdminDisputesPage() {
  await requireAdmin();
  const disputes = await getOpenDisputes();

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">
            ← Admin
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Disputes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Buyers who reported a problem after delivery. Open a dispute to read
            the discussion and resolve it.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {disputes.length === 0 ? (
          <div className="card py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="scale" size={24} /></span>
            <h3 className="mt-3 font-semibold text-navy">No open disputes</h3>
            <p className="mt-1 text-sm text-slate-500">
              Reported problems awaiting resolution will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {disputes.map((d) => {
              const game = getGame(d.gameSlug ?? "");
              return (
                <Link
                  key={d.id}
                  href={`/dashboard/orders/${d.orderId}`}
                  className="card block p-5 transition hover:shadow-card-hover"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="badge-danger">Disputed</span>
                        <p className="font-semibold text-navy">{d.orderId}</p>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        {d.listingTitle} · buyer {d.buyerName} · seller {d.sellerName}
                      </p>
                      {d.reason && (
                        <p className="mt-2 line-clamp-2 max-w-xl text-sm text-navy">
                          “{d.reason}”
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      {d.total != null && (
                        <p className="text-lg font-bold text-navy">{formatNaira(d.total)}</p>
                      )}
                      <p className="text-xs text-slate-400">
                        {new Date(d.createdAt).toLocaleDateString()}
                      </p>
                      <span className="text-sm font-semibold text-brand">Review →</span>
                    </div>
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
