import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyEarnings, getMyPayouts } from "@/lib/payouts";
import { formatNaira } from "@/lib/format";
import { DashboardHeader } from "@/components/DashboardHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Earnings" };

export default async function EarningsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/dashboard/earnings");

  const [earnings, payouts] = await Promise.all([getMyEarnings(), getMyPayouts()]);

  const tiles = [
    { label: "Total Earned", value: formatNaira(earnings.earned) },
    { label: "Paid Out", value: formatNaira(earnings.paid) },
    { label: "Balance Owed", value: formatNaira(earnings.balance), highlight: true },
  ];

  return (
    <div className="min-h-[70vh] bg-surface">
      <DashboardHeader
        title="Earnings"
        subtitle="What you've earned from completed sales and what has been paid out to you."
      />
      <div className="container-content py-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {tiles.map((t) => (
            <div key={t.label} className="card p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                {t.label}
              </p>
              <p
                className={`mt-2 text-2xl font-extrabold ${
                  t.highlight ? "text-brand-light" : "text-white"
                }`}
              >
                {t.value}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-4 rounded-xl bg-white/5 p-4 text-sm text-slate-400">
          Your balance is paid out manually by the G2X team. You&apos;ll see each
          payment recorded below once it&apos;s sent.
        </p>

        <h2 className="mb-3 mt-8 text-lg font-bold text-white">Payout history</h2>
        {payouts.length === 0 ? (
          <div className="card py-12 text-center">
            <p className="font-semibold text-white">No payouts yet</p>
            <p className="mt-1 text-sm text-slate-400">
              Payments sent to you will appear here.
            </p>
          </div>
        ) : (
          <div className="card divide-y divide-white/10 p-0">
            {payouts.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-semibold text-white">{formatNaira(p.amount)}</p>
                  <p className="truncate text-xs text-slate-400">
                    {new Date(p.created_at).toLocaleString()}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {p.proof_url && (
                    <a
                      href={p.proof_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-brand-light hover:text-white"
                    >
                      View receipt
                    </a>
                  )}
                  <span className="badge-success">Paid</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
