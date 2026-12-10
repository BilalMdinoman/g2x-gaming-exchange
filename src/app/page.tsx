import Link from "next/link";
import { GAMES } from "@/lib/data";
import { getFeaturedListings } from "@/lib/queries";
import {
  getHomepageSettings,
  getTournaments,
  getActiveFeaturedPlayers,
} from "@/lib/tournaments";
import { ListingCard } from "@/components/ListingCard";
import { TournamentCard, gameLabel } from "@/components/TournamentCard";
import { Icon, type IconName } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { SupportWidget } from "@/components/SupportWidget";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

// The four product pillars (spec §1) — rendered in the EXACT original trust-card design.
const PILLARS: { icon: IconName; title: string; body: string; href: string }[] = [
  {
    icon: "swords",
    title: "Compete",
    body: "Enter tournaments and leagues, climb real standings and win championships.",
    href: "/arena",
  },
  {
    icon: "users",
    title: "Connect",
    body: "Build your gaming profile, meet players and talk in tournament chat.",
    href: "/players",
  },
  {
    icon: "tag",
    title: "Trade",
    body: "Buy, sell and trade gaming accounts and digital gaming assets, safely.",
    href: "/marketplace",
  },
  {
    icon: "trophy",
    title: "Discover",
    body: "Find upcoming competitions, live matches and standout players.",
    href: "/arena",
  },
];

const STEPS = [
  { n: 1, t: "Create your profile", d: "Sign up once and build your G2X gaming identity." },
  { n: 2, t: "Compete or trade", d: "Join a tournament or browse the marketplace." },
  { n: 3, t: "Play tracked matches", d: "Follow the exact fixtures, results and rankings." },
  { n: 4, t: "Payment verified", d: "For trades, our team confirms the payment was received." },
  { n: 5, t: "Handover & confirm", d: "Accounts are handed over securely and confirmed." },
  { n: 6, t: "Build your reputation", d: "Wins, rankings and completed trades grow your profile." },
];

export default async function HomePage() {
  const settings = await getHomepageSettings();
  const [featured, upcoming, featuredPlayers, homeUser] = await Promise.all([
    getFeaturedListings(),
    getTournaments({ status: ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE"], limit: 6 }),
    getActiveFeaturedPlayers(3),
  (async () => {
      if (!getSupabasePublicEnv()) return null;
      try {
        const supabase = await createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        return user;
      } catch {
        return null;
      }
    })(),
  ]);

  return (
    <>
      {/* ---------------- HERO ----------------
          Mobile: section takes the banner's own 2:1 ratio so the whole artwork
          fits the screen width perfectly (no crop, no letterbox).
          Desktop (sm+): taller cover hero. Buttons overlay the empty centre. */}
      <section className="relative w-full overflow-hidden bg-navy">
        {/* Banner artwork (replaceable: /public/brand/g2x-hero.png) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={settings.banner_image_url ?? "/brand/g2x-hero.png"}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Contrast + glow overlays */}
        <div aria-hidden className="absolute inset-0 bg-navy/35 md:bg-navy/45" />
        <div
          aria-hidden
          className="animate-glow pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(600px circle at 50% 45%, rgba(37,99,235,0.35), transparent 60%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-navy to-transparent"
        />

        {/* Height = 50vw on mobile → exact 2:1 fit (whole banner, no crop). */}
        <div className="relative flex min-h-[50vw] items-center justify-center px-4 py-6 text-center sm:min-h-[500px] sm:py-20 md:min-h-[600px]">
          <div className="animate-fade-up flex flex-col items-center gap-2.5 sm:flex-row sm:gap-3">
            <Link
              href="/arena"
              className="btn-primary px-4 py-2 text-xs shadow-glow sm:px-6 sm:py-2.5 sm:text-sm"
            >
              Explore Tournaments
            </Link>
            <Link
              href="/marketplace"
              className="btn-secondary bg-white/10 px-4 py-2 text-xs backdrop-blur sm:px-6 sm:py-2.5 sm:text-sm"
            >
              Browse Marketplace
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------- BRANDED INTRO (glowing, animated) ---------------- */}
      <section className="relative overflow-hidden border-b border-white/10 bg-navy py-20">
        <div
          aria-hidden
          className="animate-glow pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(700px circle at 50% -10%, rgba(37,99,235,0.28), transparent 60%), radial-gradient(500px circle at 20% 120%, rgba(59,130,246,0.16), transparent 55%)",
          }}
        />
        <div className="animate-fade-up container-content relative text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-light">
            G2X The Gaming Exchange
          </p>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Compete. Connect. Trade. <span className="text-brand-light">Game.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-white/70 sm:text-lg">
            A competitive gaming platform where players connect, compete, trade and
            build their gaming identity. From tournaments and player rankings to a
            trusted marketplace for gaming accounts and digital gaming assets.
          </p>
        </div>
      </section>

      {/* ---------------- PILLARS (original trust-card design) ---------------- */}
      <section className="container-content py-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((t, i) => (
            <Reveal key={t.title} delay={i * 90}>
              <Link href={t.href} className="card block h-full p-6 transition hover:shadow-card-hover">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-light">
                  <Icon name={t.icon} size={22} />
                </div>
                <h3 className="mt-4 font-semibold text-white">{t.title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{t.body}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- TOURNAMENTS (promo, not the full system) ---------------- */}
      {settings.show_tournaments && (
        <section className="container-content py-16">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">Tournaments</h2>
              <p className="text-sm text-slate-400">Compete for prizes across G2X.</p>
            </div>
            <Link href="/arena" className="text-sm font-semibold text-brand-light hover:text-white">
              View all
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
                <Icon name="trophy" size={26} />
              </span>
              <h3 className="mt-3 font-semibold text-white">No tournaments yet</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-400">
                New G2X competitions appear here as soon as they open for registration.
              </p>
              <Link href="/signup" className="btn-primary mt-5">
                Create Free Account
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((t, i) => (
                <Reveal key={t.id} delay={i * 80}>
                  <TournamentCard t={t} />
                </Reveal>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------------- FEATURED PLAYERS (original games-card design) ---------------- */}
      {settings.show_players && featuredPlayers.length > 0 && (
        <section className="container-content pb-4">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-white">Featured players</h2>
            <p className="text-sm text-slate-400">Recognising G2X&apos;s standout competitors.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPlayers.map((fp, i) => (
              <Reveal key={fp.id} delay={i * 90}>
                <Link
                  href={fp.player_id ? `/players/${fp.player_id}` : "/players"}
                  className="card group flex items-center gap-4 p-5 transition hover:shadow-card-hover"
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-brand/10 text-xl font-extrabold text-brand-light">
                    {fp.image_url || fp.player?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fp.image_url ?? fp.player?.avatar_url ?? ""} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (fp.player?.display_name ?? "G").charAt(0)
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-white group-hover:text-brand-light">
                      {fp.player?.display_name ?? "G2X Player"}
                    </h3>
                    <p className="truncate text-sm text-slate-400">
                      {fp.title ?? fp.achievement ?? gameLabel(fp.game_slug)}
                    </p>
                  </div>
                  <span className="ml-auto text-brand-light transition group-hover:translate-x-1">
                    <Icon name="arrow-right" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- GAMES (categories inside G2X) ---------------- */}
      <section className="container-content py-16">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white">Browse by game</h2>
          <p className="text-sm text-slate-400">
            More games are added to G2X over time, for both competitions and the marketplace.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {GAMES.map((g, i) => (
            <Reveal key={g.slug} delay={i * 90}>
              <Link
                href={`/marketplace?game=${g.slug}`}
                className="card group flex items-center gap-4 p-5 transition hover:shadow-card-hover"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-brand/10 text-xl font-extrabold text-brand-light">
                  {g.name.charAt(0)}
                </span>
                <div>
                  <h3 className="font-semibold text-white group-hover:text-brand-light">
                    {g.name}
                  </h3>
                  <p className="text-sm text-slate-400">{g.blurb}</p>
                </div>
                <span className="ml-auto text-brand-light transition group-hover:translate-x-1">
                  <Icon name="arrow-right" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- FEATURED MARKETPLACE ---------------- */}
      {settings.show_marketplace && (
        <section className="container-content py-16">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">Featured accounts</h2>
              <p className="text-sm text-slate-400">Hand-picked listings from trusted sellers.</p>
            </div>
            <Link href="/marketplace" className="text-sm font-semibold text-brand-light hover:text-white">
              View all
            </Link>
          </div>
          {featured.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
                <Icon name="gamepad" size={26} />
              </span>
              <h3 className="mt-3 font-semibold text-white">No listings yet</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-400">
                Be the first to list an account, approved listings appear here.
              </p>
              <Link href="/sell" className="btn-primary mt-5">
                Sell an account
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((l, i) => (
                <Reveal key={l.id} delay={i * 80}>
                  <ListingCard listing={l} />
                </Reveal>
              ))}
            </div>
          )}
        </section>
      )}


      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="border-y border-white/10 bg-card py-16">
        <div className="container-content">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold text-white">How G2X works</h2>
            <p className="mt-1 text-sm text-slate-400">
              One platform to compete, connect and trade.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 70}>
                <div className="flex h-full gap-4 rounded-2xl border border-white/10 bg-navy/40 p-5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{s.t}</h3>
                    <p className="text-sm text-slate-400">{s.d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="container-content py-16">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy px-6 py-14 text-center text-white sm:px-12">
          <div
            aria-hidden
            className="animate-glow pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(500px circle at 50% -20%, rgba(37,99,235,0.4), transparent 60%)",
            }}
          />
          <div className="relative">
            <h2 className="text-2xl font-bold sm:text-3xl">Ready to play?</h2>
            <p className="mx-auto mt-3 max-w-md text-white/70">
              Join G2X to compete in tournaments, build your gaming identity and trade
              gaming accounts and digital assets in one trusted platform.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/signup" className="btn-primary px-6 py-2.5 text-sm">
                Create Free Account
              </Link>
              <Link href="/arena" className="btn-secondary px-6 py-2.5 text-sm">
                Explore Tournaments
              </Link>
            </div>
          </div>
        </div>
      </section>

      {homeUser && <SupportWidget userId={homeUser.id} />}
    </>
  );
}
