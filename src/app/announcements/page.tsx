import { getActiveGlobalAnnouncements } from "@/lib/announcements";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Announcements — G2X",
  description: "Latest news and updates from G2X.",
};

function fmt(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AnnouncementsPage() {
  const items = await getActiveGlobalAnnouncements(50);

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-8">
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">Announcements</h1>
          <p className="mt-1 text-sm text-slate-400">News and updates from G2X.</p>
        </div>
      </div>

      <div className="container-content py-8">
        {items.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="bell" size={26} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-white">Nothing yet</h2>
            <p className="mt-1 text-sm text-slate-400">Check back soon for news and updates.</p>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            {items.map((a) => (
              <article key={a.id} className="card p-5">
                <div className="flex items-center gap-2 text-brand-light">
                  <Icon name="bell" size={15} />
                  <span className="text-[11px] font-semibold uppercase tracking-wide">{fmt(a.created_at)}</span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-white">{a.title}</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{a.body}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
