import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getAdminAnnouncements, derivedStatus, type DerivedStatus, type AnnouncementScope } from "@/lib/announcements";
import { Icon } from "@/components/Icon";
import { setAnnouncementStatus, deleteAnnouncement } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements · G2X Admin" };

function fmt(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const STATUS_BADGE: Record<DerivedStatus, string> = {
  active: "bg-success/15 text-success",
  scheduled: "bg-brand/15 text-brand-light",
  draft: "bg-white/10 text-slate-300",
  expired: "bg-danger/15 text-danger",
};

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; scope?: string; q?: string; ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const scope = (sp.scope === "global" || sp.scope === "tournament" ? sp.scope : undefined) as AnnouncementScope | undefined;
  const q = sp.q?.trim() || undefined;
  const activeTab = (["active", "scheduled", "draft", "expired"].includes(sp.status ?? "") ? sp.status : "all") as DerivedStatus | "all";

  const all = await getAdminAnnouncements({ scope, q });
  const counts: Record<string, number> = { all: all.length, active: 0, scheduled: 0, draft: 0, expired: 0 };
  all.forEach((a) => { counts[derivedStatus(a)]++; });
  const rows = activeTab === "all" ? all : all.filter((a) => derivedStatus(a) === activeTab);

  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status: activeTab === "all" ? undefined : activeTab, scope, q, ...over };
    Object.entries(merged).forEach(([k, v]) => { if (v) p.set(k, v); });
    const s = p.toString();
    return `/admin/announcements${s ? `?${s}` : ""}`;
  };

  const TABS: { key: DerivedStatus | "all"; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "scheduled", label: "Scheduled" },
    { key: "draft", label: "Drafts" },
    { key: "expired", label: "Expired" },
  ];

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin" className="text-xs font-semibold text-brand-light hover:text-white">← Admin</Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Announcements</h1>
              <p className="mt-1 text-sm text-slate-400">Messages shown to users on the Arena and inside tournaments.</p>
            </div>
            <Link href="/admin/announcements/new" className="btn-primary">+ Create Announcement</Link>
          </div>

          {/* filters */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1.5">
              {TABS.map((t) => (
                <Link
                  key={t.key}
                  href={qs({ status: t.key === "all" ? undefined : t.key })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${activeTab === t.key ? "bg-brand text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
                >
                  {t.label} <span className="opacity-60">{counts[t.key]}</span>
                </Link>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {/* scope filter */}
              <div className="flex gap-1.5">
                <Link href={qs({ scope: undefined })} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${!scope ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>All scopes</Link>
                <Link href={qs({ scope: "global" })} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${scope === "global" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>Global</Link>
                <Link href={qs({ scope: "tournament" })} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${scope === "tournament" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>Tournament</Link>
              </div>
              {/* search */}
              <form action="/admin/announcements" method="get" className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 focus-within:border-brand">
                {scope && <input type="hidden" name="scope" value={scope} />}
                {activeTab !== "all" && <input type="hidden" name="status" value={activeTab} />}
                <Icon name="search" size={14} className="text-slate-400" />
                <input type="text" name="q" defaultValue={q ?? ""} placeholder="Search title…" className="w-36 bg-transparent text-xs text-white outline-none placeholder:text-slate-500" />
              </form>
            </div>
          </div>
        </div>
      </div>

      <div className="container-content py-6">
        {sp.ok && <div className="mb-4 rounded-lg border border-success/30 bg-success/10 p-2.5 text-sm text-success">Saved.</div>}
        {sp.error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{sp.error}</div>}

        {rows.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">No announcements here.</div>
        ) : (
          <div className="space-y-3">
            {rows.map((a) => {
              const ds = derivedStatus(a);
              return (
                <div key={a.id} className="card flex flex-wrap items-start gap-4 p-4">
                  {a.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.image_url} alt="" className="h-14 w-24 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_BADGE[ds]}`}>{ds}</span>
                      <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                        {a.scope === "global" ? "Global" : a.tournament?.name ?? "Tournament"}
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-white">{a.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-slate-400">{a.body}</p>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {a.publish_at ? `Publish ${fmt(a.publish_at)}` : "Publish: now"}
                      {a.expire_at ? ` · Expires ${fmt(a.expire_at)}` : " · No expiry"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={`/admin/announcements/${a.id}/edit`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Edit</Link>
                    {a.status === "published" ? (
                      <form action={setAnnouncementStatus}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="status" value="draft" />
                        <button className="rounded-lg border border-pending/40 px-3 py-1.5 text-xs font-semibold text-pending hover:bg-pending/10">Unpublish</button>
                      </form>
                    ) : (
                      <form action={setAnnouncementStatus}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="status" value="published" />
                        <button className="rounded-lg border border-success/40 px-3 py-1.5 text-xs font-semibold text-success hover:bg-success/10">Publish</button>
                      </form>
                    )}
                    <form action={deleteAnnouncement}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="rounded-lg border border-danger/40 p-2 text-danger hover:bg-danger/10" aria-label="Delete"><Icon name="trash" size={15} /></button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
