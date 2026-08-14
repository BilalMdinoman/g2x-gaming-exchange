import { Icon } from "@/components/Icon";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { getGame } from "@/lib/data";
import { CoverArt } from "@/components/CoverArt";
import { AdminListingActions } from "@/components/AdminListingActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review Listings · Admin" };

export default async function AdminListingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select("*, media:listing_images(url, media_type, sort_order), seller:profiles!listings_seller_id_fkey(display_name)")
    .eq("status", "PENDING_REVIEW")
    .order("created_at", { ascending: true });

  const listings = data ?? [];

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">
            ← Admin
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Review Listings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Approve accurate listings or reject ones that break the rules.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {listings.length === 0 ? (
          <div className="card py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-light"><Icon name="check" size={24} /></span>
            <h3 className="mt-3 font-semibold text-navy">No listings to review</h3>
            <p className="mt-1 text-sm text-slate-500">
              New submissions will appear here for approval.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {listings.map((l: any) => {
              const game = getGame(l.game_slug);
              const cover = (l.media ?? []).find((m: any) => m.media_type === "image");
              return (
                <div key={l.id} className="card p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover.url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <CoverArt gameSlug={l.game_slug} seed={l.id} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="badge-muted">{game?.name}</span>
                      <p className="mt-1 font-semibold text-navy">{l.title}</p>
                      <p className="text-xs text-slate-500">
                        {l.id} · by {l.seller?.display_name} · {(l.media ?? []).length} media
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{l.description}</p>
                    </div>
                    <p className="text-lg font-bold text-navy">{formatNaira(l.price)}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <Link href={`/listing/${l.id}`} className="text-sm font-semibold text-brand hover:text-brand-light">
                      Open full listing →
                    </Link>
                    <AdminListingActions listingId={l.id} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
