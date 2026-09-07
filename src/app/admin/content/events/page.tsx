import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getAdminEvents } from "@/lib/content";
import { Icon } from "@/components/Icon";
import { deleteEvent, toggleEventActive } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Events · G2X Admin" };

function fmt(iso: string | null) {
  if (!iso) return "TBA";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "TBA" : d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireSuperAdmin();
  const { ok, error } = await searchParams;
  const events = await getAdminEvents();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content" className="text-xs font-semibold text-brand-light hover:text-white">← Content</Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Upcoming Events</h1>
              <p className="mt-1 text-sm text-slate-400">Public G2X events shown on the Arena.</p>
            </div>
            <Link href="/admin/content/events/new" className="btn-primary">+ New Event</Link>
          </div>
        </div>
      </div>

      <div className="container-content py-6">
        {ok && <div className="mb-4 rounded-lg border border-success/30 bg-success/10 p-2.5 text-sm text-success">Saved.</div>}
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}

        {events.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">No events yet.</div>
        ) : (
          <div className="space-y-3">
            {events.map((e) => (
              <div key={e.id} className="card flex flex-wrap items-start gap-4 p-4">
                {e.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.image_url} alt="" className="h-14 w-24 shrink-0 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${e.is_active ? "bg-success/15 text-success" : "bg-white/10 text-slate-400"}`}>{e.is_active ? "Active" : "Inactive"}</span>
                    <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">{e.is_online ? "Online" : "Offline"}</span>
                  </div>
                  <p className="mt-1.5 font-semibold text-white">{e.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{fmt(e.starts_at)}{e.location ? ` · ${e.location}` : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/admin/content/events/${e.id}/edit`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Edit</Link>
                  <form action={toggleEventActive}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="active" value={String(!e.is_active)} />
                    <button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">{e.is_active ? "Hide" : "Show"}</button>
                  </form>
                  <form action={deleteEvent}>
                    <input type="hidden" name="id" value={e.id} />
                    <button className="rounded-lg border border-danger/40 p-2 text-danger hover:bg-danger/10" aria-label="Delete"><Icon name="trash" size={15} /></button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
