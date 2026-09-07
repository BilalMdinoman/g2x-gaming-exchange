import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getManagedPrizeClaims } from "@/lib/prizes";
import { AdminPrizeActions } from "@/components/AdminPrizeActions";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prize Payouts, Admin" };

const money = (n: number) => `₦${Number(n || 0).toLocaleString()}`;
function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AdminPrizesPage() {
  await requireAdmin();
  const claims = await getManagedPrizeClaims();
  const pending = claims.filter((c) => c.status === "pending");
  const totalPending = pending.reduce((s, c) => s + c.amount, 0);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">← Admin</Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Prize Payouts</h1>
          <p className="mt-1 text-sm text-slate-500">
            When a tournament completes, winners submit a payout claim with their bank details. Verify and mark each one paid. Pending across your tournaments:{" "}
            <span className="font-semibold text-navy">{money(totalPending)}</span>.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {claims.length === 0 ? (
          <div className="card py-16 text-center">
            <Icon name="trophy" size={32} className="mx-auto text-slate-600" />
            <h3 className="mt-3 font-semibold text-white">No prize claims yet</h3>
            <p className="mt-1 text-sm text-slate-400">Winners appear here after a completed tournament and their claim submission.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {claims.map((c) => (
              <div key={c.id} className="card p-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  {/* winner + tournament */}
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-white">
                      {c.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        c.playerName.charAt(0).toUpperCase()
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{c.playerName}</p>
                      <Link href={`/arena/${c.slug ?? c.tournamentId}`} className="truncate text-xs text-slate-400 hover:text-brand-light">
                        {c.tournamentName}
                      </Link>
                      <p className="mt-0.5 text-[11px] uppercase tracking-wide text-slate-500">Position {c.position} · claimed {fmtDate(c.createdAt)}</p>
                    </div>
                  </div>

                  {/* amount + status */}
                  <div className="text-left md:text-right">
                    <p className="font-display text-xl font-bold text-success">{money(c.amount)}</p>
                    {c.status === "paid" ? (
                      <span className="badge-success mt-1 inline-flex">Paid</span>
                    ) : c.status === "rejected" ? (
                      <span className="mt-1 inline-flex rounded-md bg-danger/15 px-2 py-0.5 text-[11px] font-semibold text-danger">Rejected</span>
                    ) : (
                      <span className="mt-1 inline-flex rounded-md bg-pending/15 px-2 py-0.5 text-[11px] font-semibold text-pending">Pending</span>
                    )}
                  </div>
                </div>

                {/* bank details */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-navy/40 p-3 text-sm sm:grid-cols-4">
                  <div><p className="text-[11px] uppercase text-slate-500">Account Name</p><p className="text-white">{c.accountName ?? "—"}</p></div>
                  <div><p className="text-[11px] uppercase text-slate-500">Bank</p><p className="text-white">{c.bankName ?? "—"}</p></div>
                  <div><p className="text-[11px] uppercase text-slate-500">Account No.</p><p className="text-white">{c.accountNumber ?? "—"}</p></div>
                  <div><p className="text-[11px] uppercase text-slate-500">Phone</p><p className="text-white">{c.phone ?? "—"}</p></div>
                </div>

                {/* paid / rejected detail */}
                {c.status === "paid" && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>Paid {fmtDate(c.paidAt)}</span>
                    {c.reference && <span>Ref: <span className="text-slate-300">{c.reference}</span></span>}
                    {c.proofUrl && <a href={c.proofUrl} target="_blank" rel="noreferrer" className="text-brand-light hover:text-white">View receipt</a>}
                  </p>
                )}
                {c.status === "rejected" && c.note && (
                  <p className="mt-3 text-xs text-slate-400">Reason: <span className="text-slate-300">{c.note}</span></p>
                )}

                {/* actions */}
                {c.status === "pending" && (
                  <div className="mt-4">
                    <AdminPrizeActions claimId={c.id} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
