import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/Icon";
import { addFeaturedPlayer, updateFeaturedPlayer, removeFeaturedPlayer } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Featured Players · G2X Admin" };

/* eslint-disable @typescript-eslint/no-explicit-any */

export default async function FeaturedPlayersPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireSuperAdmin();
  const { ok, error } = await searchParams;

  const supabase = await createClient();
  const [{ data: featured }, { data: players }] = await Promise.all([
    supabase
      .from("featured_players")
      .select("id, sort_order, is_active, achievement, title, player:profiles!featured_players_player_id_fkey(id, display_name, username, avatar_url, country)")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, display_name, username").order("display_name", { ascending: true }).limit(200),
  ]);

  const rows = ((featured as any[]) ?? []).map((f) => ({ ...f, player: Array.isArray(f.player) ? f.player[0] : f.player }));
  const playerList = (players as any[]) ?? [];

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin/content" className="text-xs font-semibold text-brand-light hover:text-white">← Content</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Featured Players</h1>
          <p className="mt-1 text-sm text-slate-400">Showcase existing players on the Arena. Their real profile data is pulled automatically.</p>
        </div>
      </div>

      <div className="container-content grid gap-8 py-6 lg:grid-cols-[1fr_1.3fr]">
        {/* add */}
        <div>
          <div className="card p-5">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Add a player</h2>
            {ok && <div className="mb-3 rounded-lg border border-success/30 bg-success/10 p-2.5 text-sm text-success">Saved.</div>}
            {error && <div className="mb-3 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-sm text-[#f87171]">{error}</div>}
            <form action={addFeaturedPlayer} className="space-y-3">
              <select name="player_id" required className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none focus:border-brand">
                <option value="">Select a player…</option>
                {playerList.map((p) => (
                  <option key={p.id} value={p.id}>{p.display_name || p.username || p.id}</option>
                ))}
              </select>
              <input name="achievement" placeholder="Highlight (optional) e.g. Kano Cup Champion" className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand" />
              <button className="btn-primary w-full justify-center">Add featured player</button>
            </form>
          </div>
        </div>

        {/* list */}
        <div>
          <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">Featured ({rows.length})</h2>
          {rows.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-500">None featured yet.</div>
          ) : (
            <div className="space-y-3">
              {rows.map((f) => (
                <form key={f.id} action={updateFeaturedPlayer} className="card flex flex-wrap items-center gap-3 p-4">
                  <input type="hidden" name="id" value={f.id} />
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/20 text-sm font-bold text-white">
                    {f.player?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.player.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : ((f.player?.display_name || f.player?.username || "?").charAt(0).toUpperCase())}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{f.player?.display_name || f.player?.username || "Player"}</p>
                    <p className="truncate text-xs text-slate-500">{f.achievement || (f.player?.country ?? "")}</p>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-slate-300">
                    <input type="checkbox" name="is_active" value="true" defaultChecked={!!f.is_active} className="h-4 w-4 rounded border-white/20 bg-transparent" /> Active
                  </label>
                  <input type="number" name="sort_order" defaultValue={f.sort_order ?? ""} placeholder="Order" className="w-16 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-sm text-white outline-none focus:border-brand" />
                  <button className="btn-secondary text-xs">Save</button>
                  <button formAction={removeFeaturedPlayer} className="rounded-lg border border-danger/40 p-2 text-danger hover:bg-danger/10" aria-label="Remove"><Icon name="trash" size={15} /></button>
                </form>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
