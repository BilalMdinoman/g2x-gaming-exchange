import { getMyFavorites } from "@/lib/queries";
import { ListingCard } from "@/components/ListingCard";
import { DashboardHeader, EmptyState } from "@/components/DashboardHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Favorites" };

export default async function FavoritesPage() {
  const favorites = await getMyFavorites();

  return (
    <div className="bg-surface min-h-[70vh]">
      <DashboardHeader
        title="Favorites"
        subtitle="Listings you've saved. Tap the heart on any account to add or remove it."
      />
      <div className="container-content py-8">
        {favorites.length === 0 ? (
          <EmptyState
            icon="heart"
            title="No favorites yet"
            body="Browse the marketplace and tap “Save” on any account to keep it here."
            ctaHref="/marketplace"
            ctaLabel="Browse marketplace"
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
