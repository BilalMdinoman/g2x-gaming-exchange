import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { SecurityForm } from "@/components/SecurityForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Security" };

export default async function SecuritySettings() {
  const profile = await getMyProfile();
  if (!profile) redirect("/login?redirect=/dashboard/settings/security");

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/dashboard/settings" className="text-xs font-semibold text-brand-light hover:text-white">← Settings</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Security</h1>
          <p className="mt-1 text-sm text-slate-400">Manage your password.</p>
        </div>
      </div>
      <div className="container-content max-w-2xl py-8">
        <SecurityForm />
      </div>
    </div>
  );
}
