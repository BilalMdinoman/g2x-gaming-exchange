import { SellForm } from "@/components/SellForm";
import { getPlatformSettings } from "@/lib/orders";
import { commissionFromSettings } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sell an Account",
  description: "List your gaming account for sale. Clear pricing, reviewed before it goes live.",
};

export default async function SellPage() {
  const settings = await getPlatformSettings();
  const commission = commissionFromSettings(settings);
  return (
    <div className="bg-surface">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-8">
          <h1 className="text-2xl font-bold text-navy">Sell an account</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            List your gaming account in a few steps. Every listing is reviewed
            before it goes live, and you&apos;ll see exactly what you earn after
            fees.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        <SellForm commission={commission} />
      </div>
    </div>
  );
}
