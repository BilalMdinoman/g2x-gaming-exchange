import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { gameLabel } from "@/components/TournamentCard";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search · G2X Admin" };

/* eslint-disable @typescript-eslint/no-explicit-any */

export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();
  const { q } = await searchParams;
  const term = (q ?? "").trim();

  let tournaments: any[] = [];
  let players: any[] = [];

  if (term.length >= 1) {
    const supabase = await createClient();
    const like = `%${term}%`;
    const [t, p] = await Promise.all([
      supabase
        .from("tournaments")
        .select("id, slug, name, game_slug, status")
        .ilike("name", like)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("profiles")
        .select("id, display_name, username, country, avatar_url")
        .or(`display_name.ilike.${like},username.ilike.${like}`)
        .limit(20),
    ]);
    tournaments = (t.data as any[]) ?? [];
    players = (p.data as any[]) ?? [];
  }

  const total = tournaments.length + players.length;

  return (
    <div className="min-h-[70vh] bg-surface">
      {/* header band */}
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/admin" className="text-xs font-semibold text-brand-light hover:text-white">
            ← Admin
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Search</h1>
          <form action="/admin/search" method="get" className="mt-4 flex max-w-xl items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 focus-within:border-brand">
            <Icon name="search" size={16} className="text-slate-400" />
            <input
              type="text"
              name="q"
              defaultValue={term}
              placeholder="Search players and tournaments…"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
              autoFocus
            />
            <button className="btn-primary px-5 py-1.5 text-xs">Search</button>
          </form>
        </div>
      </div>

      <div className="container-content space-y-8 py-8">
        {term.length === 0 ? (
          <p className="text-sm text-slate-500">Type a player name, username, or tournament name above.</p>
        ) : total === 0 ? (
          <p className="text-sm text-slate-500">No results for “{term}”.</p>
        ) : (
          <>
            {/* tournaments */}
            <section>
              <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
                Tournaments ({tournaments.length})
              </h2>
              {tournaments.length === 0 ? (
                <p className="text-sm text-slate-500">No matching tournaments.</p>
              ) : (
                <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10">
                  {tournaments.map((t) => (
                    <Link
                      key={t.id}
                      href={`/admin/tournaments/${t.id}`}
                      className="flex items-center gap-3 bg-white/[0.02] px-4 py-3 transition hover:bg-white/[0.05]"
                    >
                      <Icon name="trophy" size={16} className="shrink-0 text-[#F5B301]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{t.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {t.game_slug ? gameLabel(t.game_slug) : "—"} · {t.status}
                        </p>
                      </div>
                      <Icon name="arrow-right" size={14} className="shrink-0 text-slate-500" />
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* players */}
            <section>
              <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white">
                Players ({players.length})
              </h2>
              {players.length === 0 ? (
                <p className="text-sm text-slate-500">No matching players.</p>
              ) : (
                <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10">
                  {players.map((p) => (
                    <Link
                      key={p.id}
                      href={`/admin/players/${p.id}`}
                      className="flex items-center gap-3 bg-white/[0.02] px-4 py-3 transition hover:bg-white/[0.05]"
                    >
                      {p.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-brand-light">
                          {(p.display_name || p.username || "?").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{p.display_name || "Unnamed player"}</p>
                        <p className="truncate text-xs text-slate-500">
                          @{p.username || "player"}
                          {p.country ? ` · ${p.country}` : ""}
                        </p>
                      </div>
                      <Icon name="arrow-right" size={14} className="shrink-0 text-slate-500" />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
