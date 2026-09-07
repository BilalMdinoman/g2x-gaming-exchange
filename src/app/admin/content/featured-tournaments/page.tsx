import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { gameLabel } from "@/components/TournamentCard";
import { setTournamentFeatured } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Featured Tournaments · G2X Admin" };

/* eslint-disable @typescript-eslint/no-explicit-any */

export default async function FeaturedTournamentsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireSuperAdmin();
  const { ok, error } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase
    .from("tournaments")
    .select("id, name, game_slug, status, poster_url, banner_url, featured, featured_order")
    .neq("status", "DRAFT")
    .order("featured", { ascending: false })
    .order("featured_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  const tournaments = (data as any[]) ?? [];

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content" className="text-xs font-semibold text-brand-light hover:text-white">← Content</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Featured Tournaments</h1>
          <p className="mt-1 text-sm text-slate-400">Pick which existing tournaments to showcase on the Arena. Cards pull live data automatically.</p>
        </div>
      </div>

      <div className="container-content py-6">
        {ok && <div className="mb-4 rounded-lg border border-success/30 bg-success/10 p-2.5 text-sm text-success">Saved.</div>}
        {error && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}

        {tournaments.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">No tournaments yet. <Link href="/admin/tournaments/new" className="text-brand-light">Create one</Link>.</div>
        ) : (
          <div className="space-y-3">
            {tournaments.map((t) => (
              <form key={t.id} action={setTournamentFeatured} className="card flex flex-wrap items-center gap-4 p-4">
                <input type="hidden" name="id" value={t.id} />
                {(t.poster_url || t.banner_url) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.poster_url || t.banner_url} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-xs font-bold text-brand-light">{t.name.replace(/^G2X\s*/, "").charAt(0)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.game_slug ? gameLabel(t.game_slug) : "—"} · {t.status}</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" name="featured" value="true" defaultChecked={!!t.featured} className="h-4 w-4 rounded border-white/20 bg-transparent" />
                  Featured
                </label>
                <input type="number" name="featured_order" defaultValue={t.featured_order ?? ""} placeholder="Order" className="w-20 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-sm text-white outline-none focus:border-brand" />
                <button className="btn-secondary text-xs">Save</button>
              </form>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
