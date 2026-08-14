import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGame } from "@/lib/data";
import { getListingById, isFavorited } from "@/lib/queries";
import { getPlatformSettings } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { formatNaira, calcFees, commissionFromSettings } from "@/lib/format";
import { Gallery } from "@/components/Gallery";
import { Stars } from "@/components/Stars";
import { FavoriteButton } from "@/components/FavoriteButton";
import { BuyButton } from "@/components/BuyButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) return { title: "Listing not found" };
  const game = getGame(listing.gameSlug);
  const cover = listing.media.find((m) => m.type === "image")?.url;
  const description =
    listing.description?.slice(0, 160) ||
    `Buy this ${game?.name ?? "gaming"} account on G2X for ${formatNaira(listing.price)}. Verified sellers and protected payments.`;
  return {
    title: listing.title,
    description,
    alternates: { canonical: `/listing/${listing.id}` },
    openGraph: {
      title: listing.title,
      description,
      type: "website",
      images: cover ? [{ url: cover }] : undefined,
    },
  };
}

const STEPS = [
  "Place order",
  "Make payment",
  "Payment is verified",
  "Seller provides the account",
  "Buyer verifies",
  "Transaction is completed",
];

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) notFound();

  const game = getGame(listing.gameSlug);
  const seller = listing.seller;
  const settings = await getPlatformSettings();
  const fees = calcFees(listing.price, commissionFromSettings(settings));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const favorited = user ? await isFavorited(listing.id) : false;

  // Structured data so the listing can show as a rich product result in search.
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description ?? `${game?.name ?? "Gaming"} account on G2X`,
    category: game?.name ?? "Gaming account",
    image: listing.media.filter((m) => m.type === "image").map((m) => m.url),
    offers: {
      "@type": "Offer",
      price: listing.price,
      priceCurrency: "NGN",
      availability:
        listing.status === "SOLD"
          ? "https://schema.org/SoldOut"
          : "https://schema.org/InStock",
    },
    ...(listing.seller.rating > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: listing.seller.rating,
            reviewCount: Math.max(listing.seller.completedTransactions, 1),
          },
        }
      : {}),
  };

  return (
    <div className="bg-surface">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />
      <div className="container-content py-6">
        {/* Breadcrumb */}
        <nav className="mb-4 text-sm text-slate-500">
          <Link href="/marketplace" className="hover:text-brand">
            Marketplace
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/marketplace?game=${game?.slug}`} className="hover:text-brand">
            {game?.name}
          </Link>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          {/* LEFT: gallery */}
          <div>
            <Gallery
              media={listing.media}
              gameSlug={listing.gameSlug}
              baseSeed={listing.id}
            />
          </div>

          {/* RIGHT: purchase panel */}
          <div>
            <div className="flex items-center gap-2">
              <span className="badge-brand">{game?.name}</span>
              {listing.verified ? (
                <span className="badge-success">Verified</span>
              ) : (
                <span className="badge-muted">Unverified</span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-navy">{listing.title}</h1>
            <p className="mt-1 text-sm text-slate-500">Order ref format: {listing.id}</p>

            {/* Price + fee breakdown */}
            <div className="card mt-5 p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-extrabold text-navy">
                  {formatNaira(listing.price)}
                </span>
                {listing.status === "SOLD" ? (
                  <span className="badge-muted">Sold</span>
                ) : (
                  <span className="badge-success">Available</span>
                )}
              </div>

              <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Listing price</dt>
                  <dd className="font-medium text-navy">{formatNaira(fees.listingPrice)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Platform fee</dt>
                  <dd className="font-medium text-navy">{formatNaira(fees.platformFee)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base">
                  <dt className="font-semibold text-navy">You pay</dt>
                  <dd className="font-bold text-navy">{formatNaira(fees.buyerTotal)}</dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-col gap-2">
                {listing.status === "SOLD" ? (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-semibold text-slate-400">
                    This account has been sold
                  </div>
                ) : seller.suspended ? (
                  <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-center text-sm font-semibold text-danger">
                    This seller is suspended. Buying is disabled for your safety.
                  </div>
                ) : (
                  <BuyButton listingId={listing.id} isLoggedIn={!!user} />
                )}
                <FavoriteButton listingId={listing.id} initial={favorited} />
              </div>

              <p className="mt-4 rounded-xl bg-danger/5 p-3 text-xs text-danger">
                Never send payment outside the platform&apos;s official
                transaction instructions. Payments made elsewhere are not
                protected.
              </p>
            </div>

            {/* Seller */}
            <div className="card mt-5 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-navy font-bold text-white">
                  {seller?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={seller.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    seller?.displayName.charAt(0)
                  )}
                </span>
                <div>
                  <p className="flex items-center gap-1 font-semibold text-navy">
                    {seller?.displayName}
                    {seller?.verified && <Icon name="check" size={14} className="text-success" />}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Stars rating={seller?.rating ?? 0} />
                    <span>· {seller?.completedTransactions} completed sales</span>
                    {seller?.online && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 font-semibold text-success">
                        <span className="h-1.5 w-1.5 rounded-full bg-success" />
                        Active now
                      </span>
                    )}
                  </div>
                </div>
                {seller?.id && (
                  <Link href={`/seller/${seller.id}`} className="btn-secondary ml-auto px-4 py-2 text-xs">
                    View profile
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ACCOUNT DETAILS */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h2 className="text-lg font-bold text-navy">Account details</h2>
            <div className="card mt-3 divide-y divide-slate-100">
              {Object.entries(listing.attributes).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-slate-500">{k}</span>
                  <span className="font-medium text-navy">{String(v)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="text-slate-500">Platform</span>
                <span className="font-medium text-navy">{listing.platform}</span>
              </div>
            </div>

            <h2 className="mt-8 text-lg font-bold text-navy">Description</h2>
            <p className="card mt-3 p-5 text-sm leading-relaxed text-slate-600">
              {listing.description}
            </p>
          </div>

          {/* How the transaction works */}
          <div>
            <h2 className="text-lg font-bold text-navy">How the transaction works</h2>
            <ol className="card mt-3 space-y-1 p-3">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                    {i + 1}
                  </span>
                  <span className="text-sm text-navy">{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-slate-400">
              Your payment is only released to the seller after you confirm you
              received the account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
