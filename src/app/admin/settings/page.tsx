import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getPlatformSettings } from "@/lib/orders";
import { SettingsForm } from "@/components/SettingsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment Settings · Admin" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getPlatformSettings();

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-white">
        <div className="container-content py-6">
          <Link href="/admin" className="text-sm font-medium text-brand hover:text-brand-light">
            ← Admin
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-navy">Payment Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Set the bank account buyers pay into, and your commission.
          </p>
        </div>
      </div>
      <div className="container-content py-8">
        <SettingsForm settings={settings} />
      </div>
    </div>
  );
}
