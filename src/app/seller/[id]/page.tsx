import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicProfile } from "@/lib/queries";
import { getSellerReviews } from "@/lib/reviews";
import { isCurrentUserAdmin } from "@/lib/admin";
import { ListingCard } from "@/components/ListingCard";
import { ReviewList } from "@/components/ReviewList";
import { AdminSuspendControls } from "@/components/AdminSuspendControls";
import { Stars } from "@/components/Stars";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function SellerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPublicProfile(id);
  if (!data) notFound();

  const { profile, listings } = data;
  const name = profile.display_name ?? "Seller";
  const suspended = !!profile.is_suspended;
  const verified = !suspended && (profile.completed_transactions ?? 0) >= 10;
  const activeListings = suspended ? [] : listings.filter((l) => l.status !== "SOLD");
  const reviews = await getSellerReviews(id);
  const reviewCount = profile.review_count ?? reviews.length;
  const viewerIsAdmin = await isCurrentUserAdmin();

  return (
    <div className="min-h-[70vh] bg-surface">
      {/* Profile header */}
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content flex flex-col gap-5 py-10 sm:flex-row sm:items-center">
          <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-3xl font-bold text-white ring-1 ring-white/15">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              name.charAt(0).toUpperCase()
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-white">{name}</h1>
              {suspended ? (
                <span className="badge bg-danger/15 text-danger">
                  <Icon name="warning" size={13} /> Suspended
                </span>
              ) : verified ? (
                <span className="badge-success">
                  <Icon name="verified" size={13} /> Verified seller
                </span>
              ) : (
                <span className="badge-muted">Unverified</span>
              )}
            </div>
            {profile.username && (
              <p className="mt-0.5 text-sm text-slate-400">@{profile.username}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-300">
              <span className="flex items-center gap-1.5">
                <Stars rating={Number(profile.rating ?? 0)} />
                <span className="text-slate-400">
                  {Number(profile.rating ?? 0).toFixed(1)} ({reviewCount} review{reviewCount === 1 ? "" : "s"})
                </span>
              </span>
              <span>{profile.completed_transactions ?? 0} completed sales</span>
              {profile.country && <span>{profile.country}</span>}
              {profile.created_at && (
                <span className="text-slate-400">
                  Joined {new Date(profile.created_at).toLocaleDateString()}
                </span>
              )}
            </div>
            {(profile.seller_bio || profile.bio) && (
              <p className="mt-3 max-w-2xl text-sm text-white/70">{profile.seller_bio || profile.bio}</p>
            )}
          </div>
        </div>
      </div>

      {/* Public suspended warning */}
      {suspended && (
        <div className="border-b border-danger/30 bg-danger/10">
          <div className="container-content flex items-start gap-3 py-4">
            <span className="mt-0.5 text-danger">
              <Icon name="warning" size={20} />
            </span>
            <div>
              <p className="text-sm font-semibold text-danger">This seller is suspended</p>
              <p className="text-sm text-slate-300">
                For your safety, G2X has suspended this account. Their listings are
                hidden and you cannot buy from them right now.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Admin controls */}
      {viewerIsAdmin && (
        <div className="container-content pt-6">
          <div className="max-w-md">
            <AdminSuspendControls
              userId={profile.id}
              suspended={suspended}
              reason={profile.suspension_reason}
            />
          </div>
        </div>
      )}

      {/* Listings */}
      <div className="container-content py-8">
        <h2 className="mb-5 text-lg font-bold text-white">
          Listings by {name}{" "}
          <span className="text-sm font-normal text-slate-400">({activeListings.length})</span>
        </h2>
        {activeListings.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="tag" size={24} />
            </span>
            <h3 className="mt-3 font-semibold text-white">No active listings</h3>
            <p className="mt-1 text-sm text-slate-400">This seller has nothing listed right now.</p>
            <Link href="/marketplace" className="btn-primary mt-5">
              Browse marketplace
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeListings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}

        {/* Reviews */}
        <h2 className="mb-5 mt-12 text-lg font-bold text-white">
          Reviews{" "}
          <span className="text-sm font-normal text-slate-400">({reviewCount})</span>
        </h2>
        <div className="max-w-2xl">
          <ReviewList reviews={reviews} />
        </div>
      </div>
    </div>
  );
}
