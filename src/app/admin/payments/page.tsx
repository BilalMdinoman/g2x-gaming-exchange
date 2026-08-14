import { Icon } from "@/components/Icon";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getOrdersToVerify, signProofUrl } from "@/lib/orders";
import { formatNaira } from "@/lib/format";
import { AdminPaymentActions } from "@/components/AdminPaymentActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify Payments · Admin" };

export default async function AdminPaymentsPage() {
  await requireAdmin();
  const orders = await getOrdersToVerify();

  // Pre-sign each order's latest proof screenshot
  const withProof = await Promise.all(
    orders.map(async (o) => ({
      order: o,
      proof: o.proofs?.[0],
      proofUrl: o.proofs?.[0]?.screenshot_url
        ? await signProofUrl(o.proofs[0].screenshot_url)
        : null,
    }))
  );

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">
            ← Admin
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Verify Payments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Independently confirm the money arrived in your account before
            confirming. A screenshot alone is not proof.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {withProof.length === 0 ? (
          <div className="card py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="check" size={24} /></span>
            <h3 className="mt-3 font-semibold text-navy">Nothing to verify</h3>
            <p className="mt-1 text-sm text-slate-500">
              Payments awaiting review will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {withProof.map(({ order, proof, proofUrl }) => (
              <div key={order.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-navy">{order.id}</p>
                    <p className="text-sm text-slate-500">
                      {order.listing?.title} · buyer {order.buyerName}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-navy">{formatNaira(order.total)}</p>
                </div>

                <div className="mt-4 grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Buyer reference</p>
                    <p className="font-medium text-navy">{proof?.reference ?? "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Amount stated</p>
                    <p className="font-medium text-navy">
                      {proof?.amount ? formatNaira(proof.amount) : "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Screenshot</p>
                    {proofUrl ? (
                      <a href={proofUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:text-brand-light">
                        View →
                      </a>
                    ) : (
                      <p className="text-slate-400">None</p>
                    )}
                  </div>
                  {proof?.note && (
                    <div className="sm:col-span-3">
                      <p className="text-xs text-slate-500">Note</p>
                      <p className="text-navy">{proof.note}</p>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <AdminPaymentActions orderId={order.id} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
