import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getPayoutSummary } from "@/lib/payouts";
import { formatNaira } from "@/lib/format";
import { AdminPayoutActions } from "@/components/AdminPayoutActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payouts, Admin" };

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const rows = await getPayoutSummary();
  const totalOwed = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">
            ← Admin
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Payouts</h1>
          <p className="mt-1 text-sm text-slate-500">
            After a sale completes, the seller is owed the account price. Record each
            payout you send. Outstanding across all sellers:{" "}
            <span className="font-semibold text-navy">{formatNaira(totalOwed)}</span>.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {rows.length === 0 ? (
          <div className="card py-16 text-center">
            <h3 className="font-semibold text-white">No completed sales yet</h3>
            <p className="mt-1 text-sm text-slate-400">
              Sellers appear here once they have a completed sale.
            </p>
          </div>
        ) : (
          <div className="card overflow-hidden p-0">
            {/* header row */}
            <div className="hidden grid-cols-[1.5fr_1fr_1fr_1fr_auto] gap-4 border-b border-white/10 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400 md:grid">
              <span>Seller</span>
              <span className="text-right">Earned</span>
              <span className="text-right">Paid</span>
              <span className="text-right">Balance</span>
              <span className="text-right">Action</span>
            </div>
            {rows.map((r) => (
              <div
                key={r.sellerId}
                className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 last:border-b-0 md:grid md:grid-cols-[1.5fr_1fr_1fr_1fr_auto] md:items-center md:gap-4"
              >
                <div className="min-w-0">
                  <Link href={`/seller/${r.sellerId}`} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-white">
                      {r.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        (r.displayName ?? "S").charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="truncate text-sm font-medium text-white">
                      {r.displayName ?? "Seller"}
                    </span>
                  </Link>
                  {r.balance > 0 && (
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {r.accountNumber
                        ? `${r.bankName ?? ""} · ${r.accountNumber} · ${r.accountName ?? ""}`
                        : "No payout details on file yet"}
                    </p>
                  )}
                </div>
                <span className="text-sm text-slate-300 md:text-right">
                  <span className="text-slate-500 md:hidden">Earned: </span>
                  {formatNaira(r.earned)}
                </span>
                <span className="text-sm text-slate-300 md:text-right">
                  <span className="text-slate-500 md:hidden">Paid: </span>
                  {formatNaira(r.paid)}
                </span>
                <span
                  className={`text-sm font-semibold md:text-right ${
                    r.balance > 0 ? "text-[#fbbf24]" : "text-[#4ade80]"
                  }`}
                >
                  <span className="font-normal text-slate-500 md:hidden">Balance: </span>
                  {formatNaira(r.balance)}
                </span>
                <div className="md:flex md:justify-end">
                  {r.balance > 0 ? (
                    <AdminPayoutActions sellerId={r.sellerId} balance={r.balance} />
                  ) : (
                    <span className="badge-success">Settled</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
