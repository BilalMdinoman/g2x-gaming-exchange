import Link from "next/link";
import { getGame } from "@/lib/data";
import { formatNaira } from "@/lib/format";
import { Stars } from "@/components/Stars";
import { CoverArt } from "@/components/CoverArt";
import { Icon } from "@/components/Icon";
import type { ListingView } from "@/lib/queries";

export function ListingCard({ listing }: { listing: ListingView }) {
  const game = getGame(listing.gameSlug);
  const seller = listing.seller;
  const coverPhoto = listing.media.find((m) => m.type === "image");
  // Show up to 3 key attributes on the card
  const keyAttrs = Object.entries(listing.attributes).slice(0, 3);

  return (
    <Link
      href={`/listing/${listing.id}`}
      className="card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      {/* Cover photo if uploaded, else instant on-brand cover art */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <div className="h-full w-full transition-transform duration-300 group-hover:scale-105">
          {coverPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverPhoto.url}
              alt={listing.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <CoverArt gameSlug={listing.gameSlug} seed={listing.id} />
          )}
        </div>
        {listing.status === "SOLD" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-navy/55">
            <span className="rotate-[-8deg] rounded-lg border border-white/30 bg-navy/80 px-4 py-1.5 text-sm font-extrabold uppercase tracking-wider text-white">
              Sold
            </span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <span className="badge bg-navy/85 text-white backdrop-blur">
            {game?.name ?? listing.gameSlug}
          </span>
        </div>
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          {listing.featured && (
            <span className="badge bg-brand/90 text-white backdrop-blur">
              <Icon name="star" size={12} className="fill-white" /> Featured
            </span>
          )}
          {listing.verified && (
            <span className="badge bg-success/90 text-white backdrop-blur">
              <Icon name="check" size={12} /> Verified
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-navy group-hover:text-brand">
          {listing.title}
        </h3>

        <dl className="mt-3 grid grid-cols-1 gap-1.5">
          {keyAttrs.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between text-xs">
              <dt className="text-slate-500">{k}</dt>
              <dd className="font-medium text-navy">{String(v)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-xs text-slate-500">{seller.displayName}</p>
              {seller.online && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  Active now
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Stars rating={seller.rating} />
              <span className="text-xs text-slate-400">
                · {seller.completedTransactions} sales
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-lg font-bold text-navy">
            {formatNaira(listing.price)}
          </span>
          <span className="btn-primary px-4 py-2 text-xs">View Account</span>
        </div>
      </div>
    </Link>
  );
}
