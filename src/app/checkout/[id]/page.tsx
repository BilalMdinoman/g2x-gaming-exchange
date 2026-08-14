import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getListingById } from "@/lib/queries";
import { getPlatformSettings } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { getGame } from "@/lib/data";
import { formatNaira, calcFees, commissionFromSettings } from "@/lib/format";
import { CoverArt } from "@/components/CoverArt";
import { PlaceOrderButton } from "@/components/PlaceOrderButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout" };

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/checkout/${id}`);

  const listing = await getListingById(id);
  if (!listing) notFound();

  const game = getGame(listing.gameSlug);
  const settings = await getPlatformSettings();
  const fees = calcFees(listing.price, commissionFromSettings(settings));
  const ownListing = listing.seller.id === user.id;

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href={`/listing/${listing.id}`} className="text-sm font-medium text-brand hover:text-brand-light">
            ← Back to listing
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Checkout</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review your order before placing it.
          </p>
        </div>
      </div>

      <div className="container-content grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
        {/* Order summary */}
        <div>
          <div className="card flex items-center gap-4 p-4">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl">
              <CoverArt gameSlug={listing.gameSlug} seed={listing.id} />
            </div>
            <div className="min-w-0">
              <span className="badge-muted">{game?.name}</span>
              <p className="mt-1 truncate font-semibold text-navy">{listing.title}</p>
              <p className="text-xs text-slate-500">
                Sold by {listing.seller.displayName} · {listing.id}
              </p>
            </div>
          </div>

          {ownListing && (
            <p className="mt-4 rounded-xl bg-pending/10 p-3 text-sm text-[#B45309]">
              This is your own listing, you can&apos;t buy it.
            </p>
          )}

          {/* Manual payment explanation */}
          <div className="card mt-6 p-5">
            <h2 className="font-semibold text-navy">How payment works</h2>
            <ol className="mt-3 space-y-2 text-sm text-slate-600">
              <li>1. Place your order, you&apos;ll get a unique reference.</li>
              <li>2. Transfer the exact total using the payment instructions shown.</li>
              <li>3. Submit your payment proof.</li>
              <li>4. An admin verifies the payment was received.</li>
              <li>5. The seller delivers the account.</li>
              <li>6. You confirm you received it, done.</li>
            </ol>
            <p className="mt-4 rounded-xl bg-danger/5 p-3 text-xs text-danger">
              Never pay outside the official instructions on your order page.
            </p>
          </div>
        </div>

        {/* Payment box */}
        <aside>
          <div className="card p-5 lg:sticky lg:top-24">
            <h2 className="text-sm font-semibold text-navy">Order total</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Account price</dt>
                <dd className="font-medium text-navy">{formatNaira(fees.listingPrice)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Platform fee</dt>
                <dd className="font-medium text-navy">{formatNaira(fees.platformFee)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base">
                <dt className="font-semibold text-navy">Total to pay</dt>
                <dd className="font-bold text-navy">{formatNaira(fees.buyerTotal)}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <PlaceOrderButton listingId={listing.id} disabled={ownListing} />
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">
              You&apos;ll get payment instructions and a reference on the next
              screen. No money is taken automatically.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
