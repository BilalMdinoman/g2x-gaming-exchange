import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getGamingOverview } from "@/lib/adminGaming";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Requests · G2X Admin" };

// Action center — every incoming request that needs the admin, each row
// deep-links to the exact place to act (spec: pending actions).
export default async function AdminRequestsPage() {
  await requireAdmin();
  const d = await getGamingOverview();

  const matchItems = d.pending.filter((p) => p.key.startsWith("match-"));
  const regItems = d.pending.filter((p) => p.key.startsWith("reg-"));
  const otherItems = d.pending.filter((p) => !p.key.startsWith("match-") && !p.key.startsWith("reg-"));

  const Group = ({ title, icon, items }: { title: string; icon: IconName; items: typeof d.pending }) =>
    items.length === 0 ? null : (
      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
          <Icon name={icon} size={15} className="text-brand-light" /> {title}
          <span className="rounded-full bg-white/10 px-2 text-[11px] font-bold text-slate-300">{items.length}</span>
        </h2>
        <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10">
          {items.map((p) => (
            <Link
              key={p.key}
              href={p.href}
              className="flex items-center gap-3 bg-white/[0.02] px-4 py-3 transition hover:bg-white/[0.05]"
            >
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 ${p.color}`}>
                <Icon name={p.icon as IconName} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{p.count}</p>
                <p className="truncate text-xs text-slate-500">{p.sub}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-brand-light">Open →</span>
            </Link>
          ))}
        </div>
      </section>
    );

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin" className="text-xs font-semibold text-brand-light hover:text-white">
            ← Admin
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Requests &amp; pending actions</h1>
          <p className="mt-1 text-sm text-slate-400">
            {d.pending.length === 0
              ? "You're all caught up."
              : `${d.pending.length} item${d.pending.length > 1 ? "s" : ""} need your attention.`}
          </p>
        </div>
      </div>

      <div className="container-content space-y-8 py-8">
        {d.pending.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
              <Icon name="check" size={28} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-white">Nothing pending</h2>
            <p className="mt-1 text-sm text-slate-400">New match results, registrations and disputes will show up here.</p>
          </div>
        ) : (
          <>
            <Group title="Match results to confirm" icon="close" items={matchItems} />
            <Group title="Registrations to review" icon="gear" items={regItems} />
            <Group title="Disputes &amp; issues" icon="shield" items={otherItems} />
          </>
        )}
      </div>
    </div>
  );
}
