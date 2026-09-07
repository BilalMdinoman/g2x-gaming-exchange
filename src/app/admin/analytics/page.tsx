import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getGamingOverview, getFinanceDashboard, type Slice } from "@/lib/adminGaming";
import { formatNaira } from "@/lib/format";
import { TrendChart, DonutChart } from "@/components/FinanceCharts";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tournament Analytics · G2X Admin" };

const STATUS_COLOR: Record<string, string> = { Ongoing: "text-success", Upcoming: "text-brand-light", Completed: "text-slate-400", Cancelled: "text-danger", Draft: "text-slate-500" };

function Stat({ icon, label, value, accent }: { icon: IconName; label: string; value: string; accent?: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-slate-400">
        <Icon name={icon} size={15} className="text-brand-light" />
        <span className="text-xs">{label}</span>
      </div>
      <p className={`mt-1 font-display text-2xl font-bold ${accent ?? "text-white"}`}>{value}</p>
    </div>
  );
}

export default async function AdminAnalyticsPage() {
  await requireAdmin();
  const role = await getCurrentRole();
  const [d, finance] = await Promise.all([getGamingOverview(), getFinanceDashboard()]);

  const totalT = d.activeTournaments + d.upcomingTournaments + d.completedTournaments + d.cancelledTournaments;
  const statusSlices: Slice[] = [
    { label: "Ongoing", value: d.activeTournaments, color: "#16A34A" },
    { label: "Upcoming", value: d.upcomingTournaments, color: "#2563EB" },
    { label: "Completed", value: d.completedTournaments, color: "#64748b" },
    { label: "Cancelled", value: d.cancelledTournaments, color: "#DC2626" },
  ];

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin" className="text-xs font-semibold text-brand-light hover:text-white">
            ← Admin
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Tournament analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            {role.isSuperAdmin ? "Everything across G2X." : "Your assigned tournaments."} Charts, trends and data.
          </p>
        </div>
      </div>

      <div className="container-content space-y-6 py-8">
        {/* stat cards */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon="trophy" label="Total tournaments" value={String(totalT)} />
          <Stat icon="users" label="Gaming players" value={d.totalPlayers.toLocaleString()} />
          <Stat icon="calendar" label="Upcoming" value={String(d.upcomingTournaments)} />
          <Stat icon="check" label="Completed" value={String(d.completedTournaments)} />
          <Stat icon="gear" label="Pending registrations" value={String(d.pendingRegistrations)} accent="text-pending" />
          <Stat icon="gamepad" label="Results awaiting" value={String(d.resultsAwaiting)} />
          <Stat icon="coin" label="Revenue (6mo)" value={formatNaira(finance.totalRevenue)} accent="text-[#4ade80]" />
          <Stat icon="chart" label="Net profit" value={formatNaira(finance.netProfit)} accent={finance.netProfit >= 0 ? "text-[#4ade80]" : "text-[#f87171]"} />
        </div>

        {/* charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-5">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Tournament status</h2>
            {totalT === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No tournaments yet.</p>
            ) : (
              <DonutChart slices={statusSlices} centerValue={String(totalT)} centerLabel="Total" />
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Revenue vs expenses</h2>
            <p className="mb-3 text-xs text-slate-500">Last 6 months</p>
            <TrendChart points={finance.monthly} />
          </div>
        </div>

        {/* tournaments table */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Tournaments</h2>
            <Link href="/admin/tournaments" className="text-xs font-semibold text-brand-light hover:text-white">Manage all</Link>
          </div>
          {d.liveTournaments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No tournaments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3 text-left font-semibold">Tournament</th>
                    <th className="px-3 py-2 text-left font-semibold">Game</th>
                    <th className="px-3 py-2 text-left font-semibold">Players</th>
                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                    <th className="px-3 py-2 text-right font-semibold">Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {d.liveTournaments.map((r) => (
                    <tr key={r.id} className="border-b border-white/5 last:border-b-0">
                      <td className="py-3 pr-3">
                        <span className="flex items-center gap-2 font-medium text-white">
                          {r.poster ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={r.poster} alt="" className="h-7 w-7 shrink-0 rounded-md object-cover" />
                          ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand/15 text-[10px] font-bold text-brand-light">
                              {r.title.replace(/^G2X\s*/, "").charAt(0)}
                            </span>
                          )}
                          {r.title}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-400">{r.game}</td>
                      <td className="px-3 py-3 text-slate-300">{r.players}</td>
                      <td className={`px-3 py-3 font-semibold ${STATUS_COLOR[r.status] ?? "text-slate-400"}`}>{r.status}</td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`/admin/tournaments/${r.id}`} className="text-xs font-semibold text-brand-light hover:text-white">Manage</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
