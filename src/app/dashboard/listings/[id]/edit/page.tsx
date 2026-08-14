import { notFound, redirect } from "next/navigation";
import { getMyListingRaw } from "@/lib/queries";
import { getPlatformSettings } from "@/lib/orders";
import { commissionFromSettings } from "@/lib/format";
import { DashboardHeader } from "@/components/DashboardHeader";
import { EditListingForm } from "@/components/EditListingForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit listing" };

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = await getMyListingRaw(id);
  if (!listing) notFound();
  if (listing.status === "SOLD") redirect("/dashboard/listings");
  const commission = commissionFromSettings(await getPlatformSettings());

  return (
    <div className="min-h-[70vh] bg-surface">
      <DashboardHeader title="Edit listing" subtitle="Update your account listing details." />
      <div className="container-content py-8">
        <EditListingForm
          listing={{
            id: listing.id,
            game_slug: listing.game_slug,
            title: listing.title,
            price: listing.price,
            platform: listing.platform,
            description: listing.description,
            attributes: listing.attributes,
          }}
          commission={commission}
        />
      </div>
    </div>
  );
}
