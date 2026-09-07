import Link from "next/link";
import { getPlayerDirectory } from "@/lib/players";
import { Icon } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Players",
  description: "Discover G2X players — profiles, rankings and gaming identities across the platform.",
};

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const players = await getPlayerDirectory(q);

  return (
    <div className="bg-surface min-h-[70vh]">
      {/* Header — same compact style as the Marketplace page */}
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <h1 className="text-2xl font-bold text-navy">Players</h1>
          <p className="mt-1 text-sm text-slate-500">
            Discover the G2X community. Open any player&apos;s profile to see their tournaments, results and gaming identity.
          </p>
          <form className="mt-5 flex max-w-md gap-2" action="/players">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search players by name or username"
              className="w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <button type="submit" className="btn-primary px-6">Search</button>
          </form>
        </div>
      </div>

      <div className="container-content py-8">
        {players.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="users" size={28} />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-white">No players found</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              {q ? "Try a different search." : "Player profiles will appear here as the community grows."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {players.map((p, i) => (
              <Reveal key={p.id} delay={i * 40}>
                <Link href={`/players/${p.id}`} className="card group relative block overflow-hidden">
                  {/* portrait card — same style as the Arena featured-player cards */}
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-brand/25 to-navy">
                    {p.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.avatar_url} alt="" className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center font-display text-5xl font-bold text-white/25">
                        {(p.display_name ?? p.username ?? "G").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-navy via-navy/70 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3">
                      <h3 className="truncate font-display text-sm font-bold uppercase tracking-wide text-white group-hover:text-brand-light">
                        {p.display_name ?? "G2X Player"}
                      </h3>
                      {p.username && <p className="truncate text-[11px] text-slate-300">@{p.username}</p>}
                      {(p.state || p.country) && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400">
                          <Icon name="pin" size={11} /> {[p.state, p.country].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
