import Link from "next/link";
import type { FinanceDashboard } from "@/lib/adminGaming";
import { formatNaira } from "@/lib/format";
import { TrendChart, DonutChart } from "@/components/FinanceCharts";
import { Icon, type IconName } from "@/components/Icon";

const STATUS_COLOR: Record<string, string> = {
  Ongoing: "text-success",
  Upcoming: "text-brand-light",
  Completed: "text-slate-400",
  Cancelled: "text-danger",
  Draft: "text-slate-500",
};

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - Date.parse(iso);
  if (isNaN(diff)) return "";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

function StatCard({
  icon,
  label,
  value,
  sub,
  tint,
  valueClass,
}: {
  icon: IconName;
  label: string;
  value: string;
  sub?: string;
  tint: string;
  valueClass?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
          <Icon name={icon} size={18} />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-slate-400">{label}</p>
          <p className={`mt-0.5 break-words font-display text-lg font-bold sm:text-xl ${valueClass ?? "text-white"}`}>{value}</p>
          {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, tint }: { label: string; value: string; tint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/5 py-2.5 text-sm last:border-b-0">
      <span className="min-w-0 text-slate-400">{label}</span>
      <span className={`shrink-0 font-semibold ${tint ?? "text-white"}`}>{value}</span>
    </div>
  );
}

export function FinanceDashboardView({ f }: { f: FinanceDashboard }) {
  const moneyIn = f.mkGrossVolume + f.gmRegRevenue + f.gmOtherIncome;
  const moneyOut = f.mkPaidOut + f.gmPrizesPaid + f.gmExpenses;

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
          </Link>
          <h1 className="heading-title text-3xl text-navy">Finance</h1>
          <p className="mt-1 text-sm text-slate-500">
            {f.scoped
              ? "Money in and out of your assigned tournaments."
              : "Every naira across the G2X marketplace and gaming — revenue, payouts, prizes and profit."}
          </p>
        </div>
      </div>

      <div className="container-content space-y-6 py-8">
        {/* ---- Headline ---- */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard
            icon="chart"
            label="Net Profit"
            value={formatNaira(f.netProfit)}
            sub="Revenue − payouts − expenses"
            tint={f.netProfit >= 0 ? "bg-success/15 text-success" : "bg-danger/15 text-danger"}
            valueClass={f.netProfit >= 0 ? "text-[#4ade80]" : "text-[#f87171]"}
          />
          <StatCard icon="coin" label="G2X Revenue" value={formatNaira(f.totalRevenue)} sub="Commission + fees + income" tint="bg-success/15 text-success" />
          <StatCard icon="card" label="Gross Volume" value={formatNaira(f.grossVolume)} sub="Processed through G2X" tint="bg-brand/15 text-brand-light" />
          <StatCard
            icon="bag"
            label="Owed to Sellers"
            value={formatNaira(f.mkOutstanding)}
            sub="Marketplace payables"
            tint="bg-pending/15 text-pending"
            valueClass={f.mkOutstanding > 0 ? "text-pending" : "text-white"}
          />
          <StatCard icon="medal" label="Prize Payouts" value={formatNaira(f.gmPrizesPaid)} sub="Paid to winners" tint="bg-[#F5B301]/15 text-[#F5B301]" />
          <StatCard icon="clock" label="Pending Payments" value={String(f.pendingPayments)} sub="Awaiting confirmation" tint="bg-brand/15 text-brand-light" />
        </div>

        {/* ---- Money flow ---- */}
        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Money Flow</h2>
          <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="rounded-xl border border-success/25 bg-success/5 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Money In</p>
              <p className="mt-1 break-words font-display text-lg font-bold text-[#4ade80]">{formatNaira(moneyIn)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Buyers + players</p>
            </div>
            <div className="flex items-center justify-center text-slate-500">
              <Icon name="arrow-right" size={20} className="rotate-90 sm:rotate-0" />
            </div>
            <div className="rounded-xl border border-brand/25 bg-brand/5 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">G2X Keeps (Net)</p>
              <p className="mt-1 break-words font-display text-lg font-bold text-brand-light">{formatNaira(f.netProfit)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Take rate {f.takeRatePct.toFixed(1)}%</p>
            </div>
            <div className="flex items-center justify-center text-slate-500">
              <Icon name="arrow-right" size={20} className="rotate-90 sm:rotate-0" />
            </div>
            <div className="rounded-xl border border-danger/25 bg-danger/5 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Money Out</p>
              <p className="mt-1 break-words font-display text-lg font-bold text-[#f87171]">{formatNaira(moneyOut)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Payouts + prizes + expenses</p>
            </div>
          </div>
        </div>

        {/* ---- Trend + composition ---- */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Revenue vs Expenses</h2>
              <div className="flex items-center gap-4 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Revenue
                </span>
                <span className="flex items-center gap-1.5 text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#f87171]" /> Expenses
                </span>
              </div>
            </div>
            <TrendChart points={f.monthly} />
          </div>
          <div className="card p-5">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Revenue Mix</h2>
            <DonutChart slices={f.revenueMix} centerValue={formatNaira(f.totalRevenue)} centerLabel="Revenue" />
          </div>
        </div>

        {/* ---- Two pillars ---- */}
        <div className="grid gap-6 lg:grid-cols-2">
          {!f.scoped && (
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
                <Icon name="bag" size={15} className="text-brand-light" /> Marketplace
              </h2>
              <Row label="Gross sales volume" value={formatNaira(f.mkGrossVolume)} />
              <Row label="Completed sales" value={String(f.mkCompletedSales)} />
              <Row label="Average sale" value={formatNaira(Math.round(f.avgOrderValue))} />
              <Row label="G2X commission" value={formatNaira(f.mkCommission)} tint="text-[#4ade80]" />
              <Row label="Seller earnings" value={formatNaira(f.mkSellerEarnings)} />
              <Row label="Paid to sellers" value={formatNaira(f.mkPaidOut)} />
              <Row label="Outstanding to sellers" value={formatNaira(f.mkOutstanding)} tint="text-pending" />
            </div>
          )}
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
              <Icon name="trophy" size={15} className="text-brand-light" /> Gaming
            </h2>
            <Row label="Registration fees" value={formatNaira(f.gmRegRevenue)} tint="text-[#4ade80]" />
            <Row label="Other income" value={formatNaira(f.gmOtherIncome)} />
            <Row label="Tournament expenses" value={formatNaira(f.gmExpenses)} tint="text-[#f87171]" />
            <Row label="Prize payouts" value={formatNaira(f.gmPrizesPaid)} tint="text-[#F5B301]" />
            <Row label="Gaming net" value={formatNaira(f.gmRegRevenue + f.gmOtherIncome - f.gmExpenses - f.gmPrizesPaid)} tint="text-white" />
          </div>
        </div>

        {/* ---- Where the money goes + recent movements ---- */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Where Money Goes</h2>
            <DonutChart slices={f.outflowMix} centerValue={formatNaira(moneyOut)} centerLabel="Out" />
          </div>

          <div className="card overflow-hidden p-0 lg:col-span-2">
            <div className="border-b border-white/10 px-5 py-4">
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Recent Money Movements</h2>
            </div>
            {f.recent.length === 0 ? (
              <p className="py-14 text-center text-sm text-slate-400">No transactions yet.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {f.recent.map((m, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        m.direction === "in" ? "bg-success/15 text-success" : "bg-danger/15 text-[#f87171]"
                      }`}
                    >
                      <Icon name="arrow-right" size={15} className={m.direction === "in" ? "-rotate-45" : "rotate-45"} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{m.kind}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {m.detail} · {timeAgo(m.at)}
                      </p>
                    </div>
                    <span className={`shrink-0 text-sm font-semibold ${m.direction === "in" ? "text-[#4ade80]" : "text-[#f87171]"}`}>
                      {m.direction === "in" ? "+" : "−"}
                      {formatNaira(m.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* ---- Per-tournament table ---- */}
        <div className="card overflow-hidden p-0">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Per Tournament</h2>
          </div>
          {f.tournaments.length === 0 ? (
            <p className="py-14 text-center text-sm text-slate-400">No tournament finance yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2.5 text-left font-semibold">Tournament</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Status</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Players</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Revenue</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Expenses</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Prizes</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {f.tournaments.map((t) => (
                    <tr key={t.id} className="border-b border-white/5 last:border-b-0">
                      <td className="px-5 py-3">
                        <Link href={`/admin/tournaments/${t.id}`} className="font-medium text-white hover:text-brand-light">
                          {t.name}
                        </Link>
                      </td>
                      <td className={`px-3 py-3 font-semibold ${STATUS_COLOR[t.status] ?? "text-slate-400"}`}>{t.status}</td>
                      <td className="px-3 py-3 text-center text-slate-300">{t.players}</td>
                      <td className="px-3 py-3 text-right text-slate-300">{formatNaira(t.revenue)}</td>
                      <td className="px-3 py-3 text-right text-slate-400">{formatNaira(t.expenses)}</td>
                      <td className="px-3 py-3 text-right text-brand-light">{formatNaira(t.prizesPaid)}</td>
                      <td className={`px-5 py-3 text-right font-semibold ${t.net >= 0 ? "text-success" : "text-danger"}`}>{formatNaira(t.net)}</td>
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
