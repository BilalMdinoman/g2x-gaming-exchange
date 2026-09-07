import Link from "next/link";
import { requireSuperAdmin } from "@/lib/roles";
import { getActiveFeaturedPlayers, getActiveGames } from "@/lib/tournaments";
import { createClient } from "@/lib/supabase/server";
import { setFeaturedPlayer } from "../tournaments/actions";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Featured player · Admin" };

/* eslint-disable @typescript-eslint/no-explicit-any */

const INPUT = "w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-navy";

export default async function FeaturedPlayerPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireSuperAdmin();
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const [current, games, { data: playerRows }] = await Promise.all([
    getActiveFeaturedPlayers(1),
    getActiveGames().catch(() => []),
    supabase.from("profiles").select("id, display_name, username").order("display_name", { ascending: true }).limit(500),
  ]);
  const active = current[0];
  const players = (playerRows as any[]) ?? [];

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy">
            <Icon name="arrow-right" size={14} className="rotate-180" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-navy">Featured player</h1>
          <p className="mt-1 text-sm text-slate-500">Recognise a standout player on the homepage (spec §21).</p>
        </div>
      </div>

      <div className="container-content max-w-2xl py-8">
        {ok && <div className="mb-5 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-[#4ade80]">Featured player updated.</div>}
        {error && <div className="mb-5 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-[#f87171]">{error}</div>}

        {active && (
          <div className="card mb-6 flex items-center gap-4 p-5">
            <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-brand to-[#1741B6] text-xl font-bold text-white">
              {active.image_url || active.player?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={active.image_url ?? active.player?.avatar_url ?? ""} alt="" className="h-full w-full object-cover" />
              ) : (
                (active.player?.display_name ?? "G").charAt(0)
              )}
            </span>
            <div>
              <span className="badge-brand">Currently featured</span>
              <p className="mt-1 font-bold text-navy">{active.player?.display_name ?? "G2X Player"}</p>
              <p className="text-xs text-slate-500">{active.title ?? active.achievement}</p>
            </div>
          </div>
        )}

        <form action={setFeaturedPlayer} className="card space-y-4 p-6">
          <div>
            <label className={LABEL}>Player</label>
            <select name="player_id" required defaultValue="" className={INPUT}>
              <option value="" disabled>Choose a player…</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name || p.username || p.id}{p.username ? ` (@${p.username})` : ""}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">Pick any G2X player — no need to copy their ID.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Title</label>
              <input name="title" defaultValue="Player of the Month" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Game</label>
              <select name="game_slug" className={INPUT} defaultValue={(games as any[])[0]?.slug}>
                {(games as any[]).map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL}>Achievement</label>
            <input name="achievement" placeholder="e.g. G2X Kano Cup champion" className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>Short description</label>
            <textarea name="description" rows={2} className={INPUT} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={LABEL}>Player of the Month banner (landscape)</label>
              <PhotoUpload name="image_url" label="Upload player banner" aspect="aspect-[16/9]" />
              <p className="mt-1 text-xs text-slate-500">
                This wide photo becomes the hero banner at the top of the G2X Arena. Use a clear, high-resolution
                landscape image of the player.
              </p>
            </div>
            <div>
              <label className={LABEL}>Feature for (days)</label>
              <input type="number" name="days" min={1} defaultValue={30} className={INPUT} />
            </div>
          </div>
          <div className="flex justify-end">
            <button className="btn-primary">Set featured player</button>
          </div>
        </form>
      </div>
    </div>
  );
}
