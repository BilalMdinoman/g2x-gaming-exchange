import Link from "next/link";
import {
  getTournaments,
  getActiveFeaturedPlayers,
  getStandings,
  effectiveStatus,
  type TournamentRow,
} from "@/lib/tournaments";
import { getPlayerProfile } from "@/lib/players";
import { getActiveGlobalAnnouncements } from "@/lib/announcements";
import { getActiveEvents, getActivePromotions } from "@/lib/content";
import { gameLabel } from "@/components/TournamentCard";
import { Icon, type IconName } from "@/components/Icon";
import type { ArenaCard, HeroPlayer, UpcomingRow } from "@/lib/demoArena";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "G2X Arena — Tournaments",
  description: "The G2X Arena: player of the month, live tournaments, rankings and events.",
};

const FORMAT_LABEL: Record<string, string> = {
  single_elim: "Knockout",
  double_elim: "Double Elim",
  round_robin: "Round Robin",
  group_knockout: "Groups + Knockout",
  league: "League",
  swiss: "Swiss",
  custom: "Custom",
};

const ACCENT: Record<ArenaCard["accent"], { from: string; ring: string; glyph: string }> = {
  green: { from: "from-[#0f2f1e]", ring: "ring-[#16A34A]/25", glyph: "text-[#16A34A]/25" },
  red: { from: "from-[#2a1114]", ring: "ring-[#DC2626]/25", glyph: "text-[#DC2626]/25" },
  gold: { from: "from-[#2a2410]", ring: "ring-[#F59E0B]/25", glyph: "text-[#F59E0B]/25" },
};

function mapCard(t: TournamentRow, i: number): ArenaCard {
  const accents: ArenaCard["accent"][] = ["green", "red", "gold"];
  const st = effectiveStatus(t);
  return {
    title: t.name,
    game: gameLabel(t.game_slug),
    format: FORMAT_LABEL[t.format] ?? t.type,
    poster: t.poster_url ?? t.banner_url ?? null,
    accent: accents[i % 3],
    metaA: `${t.max_players} Players`,
    metaB: st === "LIVE" ? "In progress" : "Registration",
    href: `/arena/${t.slug ?? t.id}`,
  };
}

function Bookmark() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy/70 text-slate-300 backdrop-blur">
      <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
      </svg>
    </span>
  );
}

function PosterArt({ card }: { card: ArenaCard }) {
  const a = ACCENT[card.accent];
  return (
    <div className={`relative flex h-full w-full items-center justify-center bg-gradient-to-b ${a.from} to-navy`}>
      <span className={`font-display text-5xl font-bold ${a.glyph}`}>G2X</span>
      <span className="absolute inset-x-0 bottom-2 px-2 text-center font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">
        {card.title.replace(/^G2X\s*/i, "")}
      </span>
    </div>
  );
}

function SectionHead({ icon, dot, title, href }: { icon?: IconName; dot?: boolean; title: string; href?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">
        {dot && <span className="h-2 w-2 rounded-full bg-danger" />}
        {icon && <Icon name={icon} size={15} className="text-brand-light" />}
        {title}
      </h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-light hover:text-white">
          View All <Icon name="arrow-right" size={12} />
        </Link>
      )}
    </div>
  );
}

function EmptyRail({ label }: { label: string }) {
  return (
    <div className="card flex items-center justify-center px-4 py-10 text-center text-sm text-slate-500">
      {label}
    </div>
  );
}

// ---- LIVE tournament card (poster + meta + View Tournament button) ----
function LiveCard({ card }: { card: ArenaCard }) {
  const a = ACCENT[card.accent];
  return (
    <div className={`card overflow-hidden ring-1 ${a.ring}`}>
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        {card.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.poster} alt="" className="h-full w-full object-cover" />
        ) : (
          <PosterArt card={card} />
        )}
        <span className="absolute left-3 top-3 rounded-md bg-success px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
          ● Live
        </span>
        <span className="absolute right-3 top-3">
          <Bookmark />
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-display text-base font-semibold tracking-wide text-white">{card.title}</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          {card.game} <span className="mx-1 text-slate-600">·</span> {card.format}
        </p>
        <div className="mt-3 flex items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="users" size={13} className="text-brand-light" /> {card.metaA}
          </span>
          {card.metaB && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="calendar" size={13} className="text-brand-light" /> {card.metaB}
            </span>
          )}
        </div>
        <Link
          href={card.href}
          className="mt-4 block rounded-lg border border-brand/50 py-2 text-center text-sm font-semibold text-brand-light transition hover:border-brand hover:bg-brand/10"
        >
          View Tournament
        </Link>
      </div>
    </div>
  );
}

// ---- COMPLETED tournament card (compact, 3-in-a-row) ----
function CompletedCard({ card }: { card: ArenaCard }) {
  return (
    <div className="card overflow-hidden">
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        {card.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.poster} alt="" className="h-full w-full object-cover" />
        ) : (
          <PosterArt card={card} />
        )}
        <span className="absolute left-2.5 top-2.5 rounded-md bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-100 backdrop-blur">
          Completed
        </span>
      </div>
      <div className="p-3">
        <h3 className="truncate font-display text-sm font-semibold tracking-wide text-white">{card.title}</h3>
        <p className="mt-0.5 truncate text-[11px] text-slate-400">
          {card.game} <span className="mx-1 text-slate-600">·</span> {card.format}
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 truncate text-[11px] text-slate-300">
          <Icon name="trophy" size={12} className="text-[#F5B301]" /> Winner:{" "}
          <span className="font-semibold text-white">{card.winner}</span>
        </p>
      </div>
    </div>
  );
}


function UpcomingItem({ u }: { u: UpcomingRow }) {
  return (
    <Link href={u.href} className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
      <div className="shrink-0 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-center">
        <p className="font-display text-base font-bold leading-none text-white">{u.day}</p>
        <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">{u.month}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{u.title}</p>
        <p className="truncate text-xs text-slate-400">
          {u.game} <span className="mx-1 text-slate-600">·</span> {u.format}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-brand-light">{u.opensIn}</p>
      </div>
      <span className="hidden shrink-0 rounded-md border border-white/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:block">
        Coming Soon
      </span>
      <Icon name="arrow-right" size={14} className="shrink-0 text-slate-500" />
    </Link>
  );
}

export default async function ArenaPage() {
  const [featuredRows, live, upcoming, completed, announcements, featuredTournaments, events, promotions] = await Promise.all([
    getActiveFeaturedPlayers(8),
    getTournaments({ status: ["LIVE"], limit: 6 }),
    getTournaments({ status: ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED"], limit: 6 }),
    getTournaments({ status: ["COMPLETED"], limit: 6 }),
    getActiveGlobalAnnouncements(3),
    getTournaments({ featured: true, limit: 6 }),
    getActiveEvents(6),
    getActivePromotions(4),
  ]);

  const featuredCards = featuredTournaments.map(mapCard);

  // Player of the Month = the featured entry titled "Player of the Month"
  // (set via the POTM admin page); fall back to the first featured player.
  const fp = featuredRows.find((f) => /player of the month/i.test(f.title ?? "")) ?? featuredRows[0];
  const fpProfile = fp?.player_id ? await getPlayerProfile(fp.player_id) : null;
  const hero: HeroPlayer | null = fp
    ? {
        name: (fp.player?.display_name || fpProfile?.profile.display_name || "G2X Player").toUpperCase(),
        verified: true,
        location: fp.player?.country || fpProfile?.profile.country || "",
        achievement: fp.achievement || fp.title || "Player of the Month",
        bannerUrl: fp.image_url || fp.player?.avatar_url || "/brand/g2x-monthly-player.png",
        href: fp.player_id ? `/players/${fp.player_id}` : "/players",
        stats: fpProfile
          ? [
              { label: "Tournaments", value: String(fpProfile.stats.tournaments) },
              { label: "Matches Played", value: String(fpProfile.stats.played) },
              { label: "Matches Won", value: String(fpProfile.stats.wins) },
              { label: "Win Rate", value: fpProfile.stats.played ? `${Math.round((fpProfile.stats.wins / fpProfile.stats.played) * 100)}%` : "0%" },
              { label: "Titles", value: String(fpProfile.stats.championships) },
            ]
          : [],
      }
    : null;

  // REAL tournaments only — no demo padding. Empty states show when there are none.
  const liveCards = live.map(mapCard);

  const completedCards = await Promise.all(
    completed.map(async (t, i) => {
      const table = await getStandings(t.id);
      const top = table[0];
      return { ...mapCard(t, i), winner: top?.display_name || top?.username || "TBD" };
    }),
  );

  const upcomingRows: UpcomingRow[] = upcoming.map((t) => {
    const base = t.registration_opens_at ?? t.starts_at;
    const d = base ? new Date(base) : null;
    const st = effectiveStatus(t);
    const open = st === "REGISTRATION_OPEN" || st === "REGISTRATION_CLOSING_SOON";
    return {
      title: t.name,
      game: gameLabel(t.game_slug),
      format: FORMAT_LABEL[t.format] ?? t.type,
      opensIn: open ? "Registration open" : "Upcoming",
      day: d && !isNaN(d.getTime()) ? String(d.getDate()).padStart(2, "0") : "--",
      month: d && !isNaN(d.getTime()) ? d.toLocaleString("en", { month: "short" }).toUpperCase() : "TBA",
      href: `/arena/${t.slug ?? t.id}`,
    };
  });

  // Featured players grid = the other featured entries (exclude the POTM hero).
  const featuredGrid = featuredRows
    .filter((f) => f.id !== fp?.id)
    .map((f, i) => ({
      rank: i + 1,
      name: (f.player?.display_name || "G2X Player").toUpperCase(),
      location: f.player?.country || "",
      avatar: f.image_url || f.player?.avatar_url || null,
      href: f.player_id ? `/players/${f.player_id}` : "/players",
    }));

  return (
    <div className="bg-surface min-h-screen">
      {/* ================= HERO ================= */}
      {hero ? (
        <section className="container-content py-6">
          {/* Reference layout: player photo (2/3) with PLAYER OF THE MONTH
              overlay + Achievements panel (1/3). Fixed aspect so it never
              blows up regardless of the photo's dimensions. */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* photo + overlay */}
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy lg:col-span-2">
              <div className="relative aspect-[16/10] w-full sm:aspect-[2/1]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={hero.bannerUrl} alt={hero.name} className="absolute inset-0 h-full w-full object-cover object-center" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/60 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-center p-5 sm:p-8">
                  <p className="font-display text-xl font-bold uppercase leading-none tracking-wide text-white sm:text-3xl">
                    Player
                    <br />
                    Of The <span className="text-brand-light">Month</span>
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <h1 className="heading-title text-lg text-white sm:text-2xl">{hero.name}</h1>
                    {hero.verified && <Icon name="verified" size={18} className="text-brand-light" />}
                  </div>
                  {hero.location && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-300 sm:text-sm">
                      <Icon name="pin" size={13} className="text-slate-400" /> {hero.location}
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-300 sm:text-sm">
                    <Icon name="trophy" size={13} className="text-[#F5B301]" /> {hero.achievement}
                  </p>
                </div>
              </div>
            </div>

            {/* achievements panel */}
            <div className="flex flex-col rounded-2xl border border-white/10 bg-navy p-5">
              <h2 className="mb-3 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white">
                <Icon name="trophy" size={14} className="text-[#F5B301]" /> Achievements
              </h2>
              <div className="flex-1">
                {hero.stats.length > 0 ? (
                  hero.stats.map((s) => (
                    <div key={s.label} className="flex items-center justify-between border-b border-white/10 py-2 text-sm last:border-b-0">
                      <span className="text-slate-400">{s.label}</span>
                      <span className="font-display text-base font-bold text-white">{s.value}</span>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-sm text-slate-500">No competitive stats yet.</p>
                )}
              </div>
              <Link href={hero.href} className="mt-4 inline-flex w-fit items-center gap-1 text-sm font-semibold text-brand-light underline underline-offset-4 hover:text-white">
                View Profile
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="container-content py-6">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/g2x-hero.png" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-center opacity-50" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/70 to-navy/40" />
            <div className="relative flex min-h-[240px] flex-col justify-center p-6 sm:min-h-[300px] sm:p-8">
              <p className="font-display text-3xl font-bold uppercase leading-none tracking-wide text-white sm:text-4xl">
                The Competition <span className="text-brand-light">Arena</span>
              </p>
              <p className="mt-3 max-w-md text-sm text-slate-300">
                Compete in G2X tournaments, climb the rankings and become a champion.
              </p>
              <div className="mt-5">
                <Link href="/arena" className="btn-primary w-fit">Explore Tournaments</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================= GLOBAL ANNOUNCEMENTS ================= */}
      {announcements.length > 0 && (
        <section className="container-content pb-2">
          <div className="space-y-2">
            {announcements.map((a) => (
              <Link
                key={a.id}
                href="/announcements"
                className="flex items-center gap-3 rounded-xl border border-brand/25 bg-brand/[0.07] px-4 py-3 transition hover:bg-brand/[0.12]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/20 text-brand-light">
                  <Icon name="bell" size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{a.title}</p>
                  <p className="truncate text-xs text-slate-400">{a.body}</p>
                </div>
                <Icon name="arrow-right" size={14} className="shrink-0 text-brand-light" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ================= PROMOTIONS ================= */}
      {promotions.length > 0 && (
        <section className="container-content pb-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {promotions.map((p) => (
              <Link key={p.id} href={p.cta_href || "/arena"} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-navy">
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition group-hover:opacity-70" />
                ) : (
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-brand/30 to-navy" />
                )}
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/70 to-transparent" />
                <div className="relative flex min-h-[128px] flex-col justify-center p-5">
                  <p className="font-display text-lg font-bold text-white">{p.title}</p>
                  {p.description && <p className="mt-1 line-clamp-2 max-w-sm text-sm text-slate-300">{p.description}</p>}
                  {p.cta_label && <span className="mt-3 inline-flex w-fit items-center gap-1 text-xs font-semibold text-brand-light">{p.cta_label} <Icon name="arrow-right" size={12} /></span>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ================= FEATURED TOURNAMENTS ================= */}
      {featuredCards.length > 0 && (
        <section className="container-content pb-2">
          <SectionHead icon="trophy" title="Featured Tournaments" href="/arena" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCards.map((c, i) => (
              <Link key={i} href={c.href} className="card overflow-hidden ring-1 ring-brand/25">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {c.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.poster} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <PosterArt card={c} />
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Featured</span>
                </div>
                <div className="p-4">
                  <h3 className="font-display text-base font-semibold tracking-wide text-white">{c.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{c.game} <span className="mx-1 text-slate-600">·</span> {c.format}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ================= LIVE + UPCOMING ================= */}
      <section className="container-content grid gap-6 pb-2 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionHead dot title="Live Tournaments" href="/arena" />
          {liveCards.length === 0 ? (
            <EmptyRail label="No live tournaments right now." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {liveCards.map((c, i) => (
                <LiveCard key={i} card={c} />
              ))}
            </div>
          )}
        </div>
        <div>
          <SectionHead icon="calendar" title="Upcoming Tournaments" href="/arena" />
          {upcomingRows.length === 0 ? (
            <EmptyRail label="No upcoming tournaments yet." />
          ) : (
            <div className="card divide-y divide-white/5">
              {upcomingRows.map((u, i) => (
                <UpcomingItem key={i} u={u} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================= COMPLETED + FEATURED ================= */}
      {(completedCards.length > 0 || featuredGrid.length > 0) && (
        <section className="container-content grid gap-6 py-6 lg:grid-cols-2">
          {/* completed */}
          <div>
            <SectionHead icon="check" title="Completed Tournaments" href="/arena" />
            {completedCards.length === 0 ? (
              <EmptyRail label="No completed tournaments yet." />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {completedCards.map((c, i) => (
                  <CompletedCard key={i} card={c} />
                ))}
              </div>
            )}
          </div>

          {/* featured players — real featured players only */}
          {featuredGrid.length > 0 && (
            <div>
              <SectionHead icon="star" title="Featured Players" href="/players" />
              <div className="grid grid-cols-4 gap-2">
                {featuredGrid.map((p) => (
                  <Link key={p.rank} href={p.href} className="card group relative overflow-hidden">
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-brand/20 to-navy">
                      {p.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.avatar} alt={p.name} className="h-full w-full object-cover object-top" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-white/30">
                          {p.name.charAt(0)}
                        </span>
                      )}
                      <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-navy/80 font-display text-[11px] font-bold text-brand-light backdrop-blur">
                        {p.rank}
                      </span>
                      <div aria-hidden className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-navy to-transparent" />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-1 text-center">
                      <p className="truncate text-[10px] font-bold uppercase tracking-wide text-white">{p.name}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= UPCOMING EVENTS ================= */}
      {events.length > 0 && (
        <section className="container-content py-6">
          <SectionHead icon="calendar" title="Upcoming Events" href="/arena" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => {
              const d = e.starts_at ? new Date(e.starts_at) : null;
              const dateLabel = d && !isNaN(d.getTime()) ? d.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "TBA";
              const inner = (
                <>
                  <div className="relative aspect-[16/9] w-full overflow-hidden">
                    {e.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.image_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div aria-hidden className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand/25 to-navy"><Icon name="calendar" size={28} className="text-white/30" /></div>
                    )}
                    <span className="absolute left-3 top-3 rounded-md bg-navy/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-100 backdrop-blur">{e.is_online ? "Online" : "Offline"}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-display text-base font-semibold tracking-wide text-white">{e.name}</h3>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400"><Icon name="calendar" size={12} className="text-brand-light" /> {dateLabel}{e.location ? ` · ${e.location}` : ""}</p>
                    {e.description && <p className="mt-2 line-clamp-2 text-sm text-slate-400">{e.description}</p>}
                    {e.cta_label && <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-light">{e.cta_label} <Icon name="arrow-right" size={12} /></span>}
                  </div>
                </>
              );
              const href = e.cta_href || (e.tournament_id ? `/arena/${e.tournament_id}` : null);
              return href ? (
                <Link key={e.id} href={href} className="card overflow-hidden">{inner}</Link>
              ) : (
                <div key={e.id} className="card overflow-hidden">{inner}</div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================= CTA ================= */}
      <section className="container-content pb-12">
        <div className="relative overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-r from-brand/20 via-navy to-navy p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold uppercase tracking-wide text-white">
                <Icon name="trophy" size={20} className="text-[#F5B301]" /> Ready to Compete?
              </h2>
              <p className="mt-1 text-sm text-slate-300">Join tournaments, prove your skills and become a G2X champion!</p>
            </div>
            <Link href="/arena" className="btn-primary shrink-0">
              Browse Tournaments
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
