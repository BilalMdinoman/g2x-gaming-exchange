import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { getMyPayoutDetails } from "@/lib/payouts";
import { DashboardHeader } from "@/components/DashboardHeader";
import { ProfileForm } from "@/components/ProfileForm";
import { PayoutDetailsForm } from "@/components/PayoutDetailsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const profile = await getMyProfile();
  if (!profile) redirect("/login?redirect=/dashboard/settings");
  const payoutDetails = await getMyPayoutDetails();

  return (
    <div className="min-h-[70vh] bg-surface">
      <DashboardHeader title="Settings" subtitle="Edit your profile, photo, payout details and password." />
      <div className="container-content space-y-8 py-8">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
            Profile
          </h2>
          <ProfileForm
            profile={{
              id: profile.id,
              display_name: profile.display_name,
              username: profile.username,
              bio: profile.bio ?? null,
              country: profile.country,
              avatar_url: profile.avatar_url,
              email: profile.email,
            }}
          />
        </section>

        <section id="payout-details">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-400">
            Bank and payout details
          </h2>
          <p className="mb-3 max-w-2xl text-sm text-pending">
            Add your bank account so G2X can pay you after a sale completes.
            Without this we cannot send your earnings.
          </p>
          <div className="max-w-2xl">
            <PayoutDetailsForm details={payoutDetails} />
          </div>
        </section>
      </div>
    </div>
  );
}
