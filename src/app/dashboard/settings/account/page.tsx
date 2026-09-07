import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/queries";
import { NotificationPrefs, DeleteAccount } from "@/components/AccountSettings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

/* eslint-disable @typescript-eslint/no-explicit-any */

function fmt(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export default async function AccountSettingsPage() {
  const profile: any = await getMyProfile();
  if (!profile) redirect("/login?redirect=/dashboard/settings/account");

  return (
    <div className="min-h-[70vh] bg-surface">
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content py-6">
          <Link href="/dashboard/settings" className="text-xs font-semibold text-brand-light hover:text-white">← Settings</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">Account</h1>
          <p className="mt-1 text-sm text-slate-400">Your account information, notifications and controls.</p>
        </div>
      </div>
      <div className="container-content max-w-4xl space-y-6 py-8">
        {/* account info */}
        <div className="card p-6">
          <h2 className="font-semibold text-white">Account information</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs uppercase tracking-wide text-slate-500">Email</p><p className="mt-0.5 text-sm text-white">{profile.email ?? "—"}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-slate-500">G2X Username</p><p className="mt-0.5 text-sm text-white">@{profile.username ?? "player"}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-slate-500">Member since</p><p className="mt-0.5 text-sm text-white">{fmt(profile.created_at)}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-slate-500">Public profile</p><p className="mt-0.5 text-sm"><Link href={`/players/${profile.id}`} className="text-brand-light underline underline-offset-4">View my player profile</Link></p></div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <NotificationPrefs
            prefs={{
              tournaments: profile.notify_tournaments ?? true,
              marketplace: profile.notify_marketplace ?? true,
              announcements: profile.notify_announcements ?? true,
            }}
          />
          <DeleteAccount />
        </div>
      </div>
    </div>
  );
}
