import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getAdminPromotions } from "@/lib/content";
import { Icon } from "@/components/Icon";
import { deletePromotion, togglePromotionActive } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Promotions · G2X Admin" };

function fmt(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AdminPromotionsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireSuperAdmin();
  const { ok, error } = await searchParams;
  const promos = await getAdminPromotions();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content" className="text-xs font-semibold text-brand-light hover:text-white">← Content</Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Promotional Content</h1>
              <p className="mt-1 text-sm text-slate-400">Banners and campaigns shown across the G2X experience.</p>
            </div>
            <Link href="/admin/content/promotions/new" className="btn-primary">+ New Promotion</Link>
          </div>
        </div>
      </div>

      <div className="container-content py-6">
        {ok && <div className="mb-4 rounded-lg border border-success/30 bg-success/10 p-2.5 text-sm text-success">Saved.</div>}
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}

        {promos.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">No promotions yet.</div>
        ) : (
          <div className="space-y-3">
            {promos.map((p) => {
              const start = fmt(p.starts_at);
              const end = fmt(p.ends_at);
              return (
                <div key={p.id} className="card flex flex-wrap items-start gap-4 p-4">
                  {p.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="h-14 w-28 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${p.is_active ? "bg-success/15 text-success" : "bg-white/10 text-slate-400"}`}>{p.is_active ? "Active" : "Inactive"}</span>
                    <p className="mt-1.5 font-semibold text-white">{p.title}</p>
                    {p.description && <p className="mt-0.5 line-clamp-1 text-sm text-slate-400">{p.description}</p>}
                    {(start || end) && <p className="mt-1 text-[11px] text-slate-500">{start ?? "now"} → {end ?? "no end"}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={`/admin/content/promotions/${p.id}/edit`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Edit</Link>
                    <form action={togglePromotionActive}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="active" value={String(!p.is_active)} />
                      <button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">{p.is_active ? "Hide" : "Show"}</button>
                    </form>
                    <form action={deletePromotion}>
                      <input type="hidden" name="id" value={p.id} />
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
