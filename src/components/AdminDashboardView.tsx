import Link from "next/link";
import { formatNaira } from "@/lib/format";
import { signOut } from "@/app/auth/actions";
import { Icon, type IconName } from "@/components/Icon";
import { AdminMobileNav } from "@/components/AdminMobileNav";
import type { GamingOverview } from "@/lib/adminGaming";

// Presentational G2X admin dashboard (matches the reference design).
// Every value now comes from live gaming data (spec §1) — no fake counters.

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff)) return "";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
}

const MENU: { label: string; icon: IconName; href: string; active?: boolean }[] = [
  { label: "Overview", icon: "chart", href: "/admin", active: true },
  { label: "Tournaments", icon: "trophy", href: "/admin/tournaments" },
  { label: "Players", icon: "users", href: "/admin/players" },
  { label: "Finance", icon: "coin", href: "/admin/finance" },
  { label: "Prize Payouts", icon: "medal", href: "/admin/prizes" },
  { label: "Announcements", icon: "bell", href: "/admin/announcements" },
  { label: "Content", icon: "image", href: "/admin/content" },
  { label: "Admins", icon: "shield", href: "/admin/admins" },
];

const QUICK: { label: string; href: string }[] = [
  { label: "Create Tournament", href: "/admin/tournaments/new" },
  { label: "Add Announcement", href: "/admin/announcements" },
  { label: "Add Admin", href: "/admin/admins" },
];

const STATUS_COLOR: Record<string, string> = { Ongoing: "text-success", Upcoming: "text-brand-light", Completed: "text-slate-400" };
const REG_COLOR: Record<string, string> = { Open: "text-success", Closed: "text-danger" };

function Donut({ segments, total }: { segments: { value: number; color: string }[]; total: number }) {
  const r = 54;
  const C = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-40 w-40">
      <circle cx={70} cy={70} r={r} fill="none" stroke="#1e293b" strokeWidth={16} />
      {segments.map((s, i) => {
        const len = total > 0 ? (s.value / total) * C : 0;
        const el = (
          <circle
            key={i}
            cx={70}
            cy={70}
            r={r}
            fill="none"
            stroke={s.color}
            strokeWidth={16}
            strokeDasharray={`${len} ${C - len}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 70 70)"
          />
        );
        offset += len;
        return el;
      })}
      <text x={70} y={66} textAnchor="middle" className="fill-white font-display" fontSize={26} fontWeight={700}>
        {total}
      </text>
      <text x={70} y={84} textAnchor="middle" className="fill-slate-400" fontSize={10}>
        Total
      </text>
    </svg>
  );
}

function AreaChart({ points }: { points: number[] }) {
  const w = 300;
  const h = 90;
  const pts = points.length > 1 ? points : [0, 0];
  const max = Math.max(...pts, 1);
  const step = w / (pts.length - 1);
  const coords = pts.map((p, i) => [i * step, h - (p / max) * (h - 8)]);
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-24 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#16A34A" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#rev)" />
      <path d={line} fill="none" stroke="#22c55e" strokeWidth={2} />
    </svg>
  );
}

function StatCard({ icon, tint, label, value }: { icon: IconName; tint: string; label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
          <Icon name={icon} size={18} />
        </span>
        <div>
          <p className="text-xs text-slate-400">{label}</p>
          <p className="mt-0.5 font-display text-2xl font-bold text-white">{value}</p>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">{title}</h2>
        {href && (
          <Link href={href} className="text-xs font-semibold text-brand-light hover:text-white">
            View All
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

export function AdminDashboardView({
  superAdmin,
  overview: d,
  revenue,
  unread = 0,
  adminName = "Admin",
  adminAvatar = null,
}: {
  superAdmin: boolean;
  overview: GamingOverview;
  revenue: { total: number; expenses: number; profit: number; points: number[]; labels: string[] };
  unread?: number;
  adminName?: string;
  adminAvatar?: string | null;
}) {
  const totalRevenue = revenue.total;
  const expenses = revenue.expenses;
  const profit = revenue.profit;
  const today = new Date().toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
  const liveOne = d.liveTournaments[0];

  const dOngoing = d.activeTournaments;
  const dUpcoming = d.upcomingTournaments;
  const dCompleted = d.completedTournaments;
  const dCancelled = d.cancelledTournaments;
  const dTotal = dOngoing + dUpcoming + dCompleted + dCancelled;

  const statCards = [
    { icon: "users" as IconName, tint: "bg-brand/15 text-brand-light", label: "Gaming Players", value: d.totalPlayers.toLocaleString() },
    { icon: "trophy" as IconName, tint: "bg-[#F5B301]/15 text-[#F5B301]", label: "Active Tournaments", value: String(d.activeTournaments) },
    { icon: "calendar" as IconName, tint: "bg-brand/15 text-brand-light", label: "Upcoming Tournaments", value: String(d.upcomingTournaments) },
    { icon: "users" as IconName, tint: "bg-pending/15 text-pending", label: "Pending Registrations", value: String(d.pendingRegistrations) },
    { icon: "gamepad" as IconName, tint: "bg-brand/15 text-brand-light", label: "Results Awaiting", value: String(d.resultsAwaiting) },
    { icon: "shield" as IconName, tint: "bg-danger/15 text-danger", label: "Open Issues", value: String(d.openIssues) },
  ];

  const legend = [
    { label: "Ongoing", value: dOngoing, color: "#16A34A" },
    { label: "Upcoming", value: dUpcoming, color: "#2563EB" },
    { label: "Completed", value: dCompleted, color: "#64748b" },
    { label: "Cancelled", value: dCancelled, color: "#DC2626" },
  ];

  return (
    <div className="flex min-h-screen bg-[#0a1020] text-white">
      {/* ================= SIDEBAR ================= */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/10 bg-navy lg:flex">
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-4">
          <span className="font-display text-xl font-bold tracking-wide">
            G2<span className="text-brand-light">X</span>
          </span>
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Gaming Admin</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {MENU.map((m) => (
              <Link
                key={m.label}
                href={m.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  m.active ? "bg-brand text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon name={m.icon} size={16} /> {m.label}
              </Link>
            ))}
          </div>

          <p className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">Quick Actions</p>
          <div className="space-y-1">
            {QUICK.map((q) => (
              <Link key={q.label} href={q.href} className="flex items-center gap-2 px-3 py-1.5 text-sm text-brand-light hover:text-white">
                <span className="text-base leading-none">+</span> {q.label}
              </Link>
            ))}
          </div>

          {liveOne && (
            <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center gap-2">
                <Icon name="trophy" size={16} className="text-[#F5B301]" />
                <p className="truncate text-xs font-semibold text-white">{liveOne.title}</p>
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> {liveOne.status}
              </p>
              <Link href={`/admin/tournaments/${liveOne.id}`} className="mt-2 block text-[11px] font-semibold text-brand-light hover:text-white">
                View Tournament →
              </Link>
            </div>
          )}
        </nav>

        <form action={signOut} className="border-t border-white/10 p-3">
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white">
            <Icon name="logout" size={16} /> Logout
          </button>
        </form>
      </aside>

      {/* ================= MAIN ================= */}
      <main className="min-w-0 flex-1 pb-20 lg:pb-0">
        {/* Mobile nav — hub-style (top bar + bottom nav + slide-out) */}
        <AdminMobileNav menu={MENU} quick={QUICK} unread={unread} avatarUrl={adminAvatar} name={adminName} />

        <div className="hidden flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-navy px-5 py-4 lg:flex">
          <div>
            <p className="text-xs text-slate-400">Welcome back,</p>
            <h1 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              {superAdmin ? "Super Admin" : "Admin"} <Icon name="verified" size={16} className="text-brand-light" />
            </h1>
            <p className="text-[11px] text-slate-500">Here&apos;s what&apos;s happening with G2X Gaming today.</p>
          </div>
          <div className="flex items-center gap-3">
            <form action="/admin/search" method="get" className="hidden items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-300 focus-within:border-brand sm:flex">
              <Icon name="search" size={15} className="text-slate-400" />
              <input
                type="text"
                name="q"
                placeholder="Search players, tournaments…"
                className="w-48 bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
              />
            </form>
            <Link
              href="/dashboard/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.03] text-slate-300 hover:text-white"
              aria-label="Notifications"
            >
              <Icon name="bell" size={17} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300">
              As of {today}
            </div>
          </div>
        </div>

        <div className="space-y-6 p-5">
          {/* stat cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
            {statCards.map((c) => (
              <StatCard key={c.label} {...c} />
            ))}
          </div>

          {/* middle row */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="Recent Activity" href="/admin/requests">
              <div className="space-y-1">
                {d.recent.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No recent activity yet.</p>
                ) : (
                  d.recent.map((r, i) => (
                    <Link key={i} href={r.href} className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-white/[0.03]">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${r.color}/30`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${r.color}`} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{r.title}</p>
                        <p className="truncate text-xs text-slate-500">{r.sub}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-500">{timeAgo(r.at)}</span>
                    </Link>
                  ))
                )}
              </div>
            </Panel>

            <Panel title="Tournament Overview" href="/admin/analytics">
              <div className="flex items-center gap-4">
                <Donut segments={legend.map((l) => ({ value: l.value, color: l.color }))} total={dTotal} />
                <div className="space-y-2">
                  {legend.map((l) => (
                    <div key={l.label} className="flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />
                      <span className="font-bold text-white">{l.value}</span>
                      <span className="text-slate-400">{l.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel title="Revenue Overview" href="/admin/finance">
              <p className="text-xs text-slate-500">{superAdmin ? "Platform revenue" : "Your tournaments"}</p>
              <p className="mt-1 font-display text-3xl font-bold text-[#4ade80]">{formatNaira(totalRevenue)}</p>
              <p className="text-xs text-slate-500">Total revenue (last 6 months)</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-sm font-bold text-white">{formatNaira(expenses)}</p>
                  <p className="text-[11px] text-slate-500">Expenses</p>
                </div>
                <div>
                  <p className={`text-sm font-bold ${profit >= 0 ? "text-[#4ade80]" : "text-[#f87171]"}`}>{formatNaira(profit)}</p>
                  <p className="text-[11px] text-slate-500">Net profit</p>
                </div>
              </div>
              <AreaChart points={revenue.points} />
            </Panel>
          </div>

          {/* bottom row */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <Panel title="Live Tournaments" href="/admin/tournaments">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-500">
                        <th className="py-2 pr-3 text-left font-semibold">Tournament</th>
                        <th className="px-3 py-2 text-left font-semibold">Game</th>
                        <th className="px-3 py-2 text-left font-semibold">Players</th>
                        <th className="px-3 py-2 text-left font-semibold">Status</th>
                        <th className="px-3 py-2 text-left font-semibold">Registration</th>
                        <th className="px-3 py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.liveTournaments.length === 0 ? (
                        <tr><td colSpan={6} className="py-6 text-center text-xs text-slate-500">No tournaments yet — create your first one.</td></tr>
                      ) : (
                        d.liveTournaments.map((r) => (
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
                            <td className={`px-3 py-3 font-semibold ${REG_COLOR[r.reg] ?? "text-slate-400"}`}>{r.reg}</td>
                            <td className="px-3 py-3 text-right">
                              <Link href={`/admin/tournaments/${r.id}`} className="text-xs font-semibold text-brand-light hover:text-white">
                                Manage
                              </Link>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>

            <Panel title="Pending Actions" href="/admin/requests">
              <div className="space-y-3">
                {d.pending.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">You&apos;re all caught up. 🎉</p>
                ) : (
                  <>
                    {d.pending.slice(0, 6).map((p) => (
                      <Link key={p.key} href={p.href} className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2.5 transition hover:border-white/15 hover:bg-white/[0.04]">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 ${p.color}`}>
                          <Icon name={p.icon as IconName} size={16} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">{p.count}</p>
                          <p className="truncate text-xs text-slate-500">{p.sub}</p>
                        </div>
                        <Icon name="arrow-right" size={14} className="shrink-0 text-slate-500" />
                      </Link>
                    ))}
                    {d.pending.length > 6 && (
                      <Link href="/admin/requests" className="block pt-1 text-center text-xs font-semibold text-brand-light hover:text-white">
                        View all {d.pending.length} requests →
                      </Link>
                    )}
                  </>
                )}
              </div>
            </Panel>
          </div>

          {/* Quick Actions — below Pending Actions on mobile (sidebar has them on desktop) */}
          <div className="lg:hidden">
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Quick Actions</h2>
            <div className="grid grid-cols-1 gap-2">
              {QUICK.map((q) => (
                <Link
                  key={q.label}
                  href={q.href}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-brand-light hover:bg-white/[0.06]"
                >
                  <span className="text-base leading-none">+</span> {q.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
