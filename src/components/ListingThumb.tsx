import { CoverArt } from "@/components/CoverArt";

// Small square thumbnail used in dashboards (My Listings, Sales, Purchases).
// Shows the seller's real uploaded cover photo when there is one, otherwise
// falls back to the on-brand generated cover art.
export function ListingThumb({
  gameSlug,
  seed,
  imageUrl,
  alt = "",
  className = "",
}: {
  gameSlug: string;
  seed: string;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <CoverArt gameSlug={gameSlug} seed={seed} />
      )}
    </div>
  );
}
