import { Icon } from "@/components/Icon";
import Link from "next/link";
import { GAMES } from "@/lib/data";
import { getListings } from "@/lib/queries";
import { ListingCard } from "@/components/ListingCard";

export const metadata = {
  title: "Marketplace",
  description: "Browse verified gaming account listings. Filter by game, price and platform.",
};

type SearchParams = { [key: string]: string | string[] | undefined };

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const activeGame = typeof sp.game === "string" ? sp.game : "all";
  const query = typeof sp.q === "string" ? sp.q : "";
  const onlineOnly = sp.online === "1";

  const results = await getListings({ game: activeGame, q: query, onlineOnly });

  const gameTabs = [{ slug: "all", name: "All games", icon: "" }, ...GAMES];

  // Build a link that keeps the current game + search but toggles the filter.
  const toggleOnlineHref = (() => {
    const params = new URLSearchParams();
    if (activeGame !== "all") params.set("game", activeGame);
    if (query) params.set("q", query);
    if (!onlineOnly) params.set("online", "1");
    const qs = params.toString();
    return qs ? `/marketplace?${qs}` : "/marketplace";
  })();

  // Game filter links that preserve the active search + Online Sellers toggle.
  const gameHref = (slug: string) => {
    const params = new URLSearchParams();
    if (slug !== "all") params.set("game", slug);
    if (query) params.set("q", query);
    if (onlineOnly) params.set("online", "1");
    const qs = params.toString();
    return qs ? `/marketplace?${qs}` : "/marketplace";
  };

  return (
    <div className="bg-surface">
      {/* Header */}
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <h1 className="text-2xl font-bold text-navy">Marketplace</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse verified gaming accounts from trusted sellers.
          </p>

          {/* Search */}
          <form className="mt-5 flex gap-2" action="/marketplace">
            {activeGame !== "all" && (
              <input type="hidden" name="game" value={activeGame} />
            )}
            {onlineOnly && <input type="hidden" name="online" value="1" />}
            <input
              name="q"
              defaultValue={query}
              placeholder="Search gaming accounts..."
              className="w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <button type="submit" className="btn-primary px-6">
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="container-content grid gap-8 py-8 lg:grid-cols-[220px_1fr]">
        {/* Sidebar filters */}
        <aside className="hidden lg:block">
          <div className="card sticky top-20 p-5">
            <h2 className="text-sm font-semibold text-navy">Game</h2>
            <ul className="mt-4 space-y-3">
              {gameTabs.map((g) => {
                const href = gameHref(g.slug);
                const active = activeGame === g.slug;
                return (
                  <li key={g.slug}>
                    <Link
                      href={href}
                      className={`relative inline-flex items-center pb-1 text-sm font-medium transition-colors after:absolute after:-bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all after:duration-200 ${
                        active
                          ? "text-brand-light after:w-full"
                          : "text-slate-400 hover:text-brand-light after:w-0 hover:after:w-full"
                      }`}
                    >
                      {g.name}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-6 border-t border-white/10 pt-5">
              <h2 className="text-sm font-semibold text-navy">Availability</h2>
              <Link
                href={toggleOnlineHref}
                className={`mt-3 flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  onlineOnly
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-slate-200 text-slate-500 hover:border-slate-300"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${onlineOnly ? "bg-success" : "bg-slate-400"}`} />
                  Online sellers
                </span>
                <span className={`text-xs ${onlineOnly ? "text-success" : "text-slate-400"}`}>
                  {onlineOnly ? "On" : "Off"}
                </span>
              </Link>
              <p className="mt-2 text-xs text-slate-400">
                Show only accounts from sellers who are active right now.
              </p>
            </div>
          </div>
        </aside>

        {/* Results */}
        <section>
          {/* Mobile game tabs — underline style */}
          <div className="mb-5 flex gap-6 overflow-x-auto border-b border-white/10 lg:hidden">
            {gameTabs.map((g) => {
              const href = gameHref(g.slug);
              const active = activeGame === g.slug;
              return (
                <Link
                  key={g.slug}
                  href={href}
                  className={`relative whitespace-nowrap pb-3 text-sm font-medium transition-colors after:absolute after:-bottom-px after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all after:duration-200 ${
                    active
                      ? "text-brand-light after:w-full"
                      : "text-slate-400 hover:text-brand-light after:w-0 hover:after:w-full"
                  }`}
                >
                  {g.name}
                </Link>
              );
            })}
          </div>

          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              {results.length} account{results.length === 1 ? "" : "s"} found
              {onlineOnly && " from online sellers"}
            </p>
            {/* Mobile Online Sellers toggle (sidebar hidden on small screens) */}
            <Link
              href={toggleOnlineHref}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition lg:hidden ${
                onlineOnly
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${onlineOnly ? "bg-success" : "bg-slate-400"}`} />
              Online
            </Link>
          </div>

          {results.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="search" size={24} /></span>
              <h3 className="mt-3 font-semibold text-navy">No listings found</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Try a different game or clear your search to see all available
                accounts.
              </p>
              <Link href="/marketplace" className="btn-secondary mt-5">
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
