import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { getMyPayoutDetails } from "@/lib/payouts";
import { SellingProfileForm } from "@/components/SellingProfileForm";
import { PayoutDetailsForm } from "@/components/PayoutDetailsForm";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Selling Profile" };

/* eslint-disable @typescript-eslint/no-explicit-any */

export default async function SellingProfileSettings() {
  const profile: any = await getMyProfile();
  if (!profile) redirect("/login?redirect=/dashboard/settings/selling");
  const payoutDetails = await getMyPayoutDetails();

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/dashboard/settings" className="text-xs font-semibold text-brand-light hover:text-white">← Settings</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Edit Selling Profile</h1>
          <p className="mt-1 text-sm text-slate-400">Optional. Extends your gaming profile so you can sell on the marketplace.</p>
        </div>
      </div>
      <div className="container-content max-w-2xl space-y-6 py-8">
        <SellingProfileForm
          sellerBio={profile.seller_bio ?? null}
          isSeller={!!profile.is_seller}
          identity={{ name: profile.display_name ?? "", username: profile.username ?? "", avatarUrl: profile.avatar_url ?? null }}
        />
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-pending">
            <Icon name="lock" size={15} />
            <span>Bank / payout details are private — only you and G2X admin can see them.</span>
          </div>
          <PayoutDetailsForm details={payoutDetails} />
        </div>
      </div>
    </div>
  );
}
