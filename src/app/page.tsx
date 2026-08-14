import Link from "next/link";
import { GAMES } from "@/lib/data";
import { getFeaturedListings } from "@/lib/queries";
import { ListingCard } from "@/components/ListingCard";
import { Icon, type IconName } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";

const TRUST: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "verified",
    title: "Verified listings",
    body: "Listings are reviewed before they go live, and verified accounts are clearly marked.",
  },
  {
    icon: "lock",
    title: "Tracked transactions",
    body: "Every order moves through clear, tracked stages from payment to handover.",
  },
  {
    icon: "shield",
    title: "Buyer & seller protection",
    body: "A structured dispute process protects both sides if something goes wrong.",
  },
  {
    icon: "tag",
    title: "Transparent pricing",
    body: "See the price and any platform fee up front, before you ever pay.",
  },
];

const STEPS = [
  { n: 1, t: "Place order", d: "Pick an account and start a tracked order." },
  { n: 2, t: "Make payment", d: "Follow the exact payment instructions shown." },
  { n: 3, t: "Payment verified", d: "Our team confirms the payment was received." },
  { n: 4, t: "Account delivered", d: "The seller hands over the account securely." },
  { n: 5, t: "You confirm", d: "Check the account and confirm you received it." },
  { n: 6, t: "Completed", d: "The transaction closes and the seller is paid." },
];

export default async function HomePage() {
  const featured = await getFeaturedListings();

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
          src="/brand/g2x-hero.png"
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
              href="/marketplace"
              className="btn-primary px-4 py-2 text-xs shadow-glow sm:px-8 sm:py-4 sm:text-base"
            >
              Browse Marketplace
            </Link>
            <Link
              href="/sell"
              className="btn-secondary bg-white/10 px-4 py-2 text-xs backdrop-blur sm:px-8 sm:py-4 sm:text-base"
            >
              Sell Account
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
          <h1 className="mx-auto mt-4 max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Buy. Sell. Trade. <span className="text-brand-light">Game.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">
            G2X is a gaming marketplace where players can buy, sell, and trade
            gaming accounts and digital gaming assets in one trusted platform.
          </p>
        </div>
      </section>

      {/* ---------------- TRUST ---------------- */}
      <section className="container-content py-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={i * 90}>
              <div className="card h-full p-6 transition hover:shadow-card-hover">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-light">
                  <Icon name={t.icon} size={22} />
                </div>
                <h3 className="mt-4 font-semibold text-white">{t.title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{t.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- GAMES (categories inside G2X) ---------------- */}
      <section className="container-content pb-4">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white">Browse by game</h2>
          <p className="text-sm text-slate-400">
            More categories are added to G2X over time.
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

      {/* ---------------- FEATURED ---------------- */}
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

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="border-y border-white/10 bg-card py-16">
        <div className="container-content">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold text-white">How it works</h2>
            <p className="mt-1 text-sm text-slate-400">
              Every order is tracked through six clear stages.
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
            <h2 className="text-2xl font-bold sm:text-3xl">Ready to buy or sell?</h2>
            <p className="mx-auto mt-3 max-w-md text-white/70">
              Join G2X and trade gaming accounts and digital gaming assets with
              clear pricing and a transaction workflow you can follow every step
              of the way.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/signup" className="btn-primary px-7 py-4 text-base">
                Create Free Account
              </Link>
              <Link href="/marketplace" className="btn-secondary px-7 py-4 text-base">
                Explore Marketplace
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
