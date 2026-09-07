import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

const ITEMS: { label: string; desc: string; href: string; icon: IconName }[] = [
  { label: "Edit Gaming Profile", desc: "Name, username, photo, games, style and socials.", href: "/dashboard/settings/gaming", icon: "gamepad" },
  { label: "Edit Selling Profile", desc: "Selling bio and private bank / payout details.", href: "/dashboard/settings/selling", icon: "tag" },
  { label: "Security", desc: "Change your password.", href: "/dashboard/settings/security", icon: "lock" },
  { label: "Account", desc: "Notifications and account controls.", href: "/dashboard/settings/account", icon: "gear" },
];

export default async function SettingsPage() {
  const profile = await getMyProfile();
  if (!profile) redirect("/login?redirect=/dashboard/settings");

  return (
    <div className="min-h-[70vh] bg-surface">
      <DashboardHeader title="Settings" subtitle="Manage your account, profiles and security." />
      <div className="container-content py-8">
        <div className="mx-auto max-w-2xl divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-navy">
          {ITEMS.map((it) => (
            <Link key={it.href} href={it.href} className="flex items-center gap-4 px-5 py-4 transition hover:bg-white/[0.03]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand-light">
                <Icon name={it.icon} size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-base font-semibold text-brand-light underline underline-offset-4">{it.label}</span>
                <p className="mt-0.5 text-sm text-slate-400">{it.desc}</p>
              </div>
              <Icon name="arrow-right" size={16} className="shrink-0 text-slate-500" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
