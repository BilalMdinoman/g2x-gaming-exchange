import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardCounts, getMyProfile } from "@/lib/queries";
import { formatNaira } from "@/lib/format";
import { SuspensionBanner } from "@/components/SuspensionBanner";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const SECTIONS: { label: string; desc: string; icon: IconName; href: string }[] = [
  { label: "My Tournaments", desc: "Registrations, fixtures & results", icon: "trophy", href: "/dashboard/tournaments" },
  { label: "My Purchases", desc: "Orders you've placed", icon: "bag", href: "/dashboard/purchases" },
  { label: "My Listings", desc: "Accounts you're selling", icon: "tag", href: "/dashboard/listings" },
  { label: "My Sales", desc: "Accounts you've sold", icon: "coin", href: "/dashboard/sales" },
  { label: "Earnings", desc: "Balance & payout history", icon: "coin", href: "/dashboard/earnings" },
  { label: "Favorites", desc: "Saved listings", icon: "heart", href: "/dashboard/favorites" },
  { label: "Notifications", desc: "Updates on your activity", icon: "bell", href: "/dashboard/notifications" },
  { label: "Settings", desc: "Profile & account", icon: "gear", href: "/dashboard/settings" },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/dashboard");

  const [counts, profile] = await Promise.all([getDashboardCounts(), getMyProfile()]);
  const displayName = profile?.display_name ?? user.email?.split("@")[0] ?? "there";

  const stats: { label: string; value: string; icon: IconName; href: string }[] = [
    { label: "Total Sales", value: String(counts.totalSales), icon: "coin", href: "/dashboard/sales" },
    { label: "Total Earnings", value: formatNaira(counts.totalEarnings), icon: "coin", href: "/dashboard/sales" },
    { label: "Active Listings", value: String(counts.activeListings), icon: "tag", href: "/dashboard/listings" },
    { label: "Completed Orders", value: String(counts.completedOrders), icon: "check", href: "/dashboard/purchases" },
  ];

  return (
    <div className="min-h-[70vh] bg-surface">
      {/* Header */}
      <div className="border-b border-white/10 bg-navy">
        <div className="container-content flex flex-wrap items-center gap-4 py-8">
          <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand to-[#1741B6] text-lg font-bold text-white ring-1 ring-white/15">
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </span>
          <div>
            <p className="text-sm text-white/50">Dashboard</p>
            <h1 className="text-2xl font-bold text-white">Welcome, {displayName}</h1>
          </div>
          <Link href="/sell" className="btn-primary ml-auto px-5 py-2.5">
            + List an account
          </Link>
        </div>
      </div>

      <div className="container-content py-8">
        {profile?.is_suspended && (
          <div className="mb-6">
            <SuspensionBanner reason={profile.suspension_reason} />
          </div>
        )}

        {/* Overview stats — table-style panel */}
        <div className="card overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <h2 className="text-sm font-semibold text-white">Overview</h2>
            <span className="text-xs text-slate-400">Your account at a glance</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-white/10">
            {stats.map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className="group border-b border-white/10 px-5 py-6 transition hover:bg-white/[0.03] lg:border-b-0"
              >
                <div className="flex items-center gap-2 text-brand-light">
                  <Icon name={s.icon} size={18} />
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    {s.label}
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white group-hover:text-brand-light">
                  {s.value}
                </p>
              </Link>
            ))}
          </div>
        </div>

        {/* Quick actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/arena" className="btn-secondary px-6 py-3">
            Explore tournaments
          </Link>
          <Link href={`/players/${user.id}`} className="btn-secondary px-6 py-3">
            View my player profile
          </Link>
          <Link href={`/seller/${user.id}`} className="btn-secondary px-6 py-3">
            View my seller profile
          </Link>
        </div>

        {/* Sections */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((s) => (
            <Link
              key={s.label}
              href={s.href}
              className="card flex items-center gap-4 p-5 transition hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand-light">
                <Icon name={s.icon} size={20} />
              </span>
              <div>
                <h3 className="font-semibold text-white">{s.label}</h3>
                <p className="text-sm text-slate-400">{s.desc}</p>
              </div>
              <span className="ml-auto text-brand-light">
                <Icon name="arrow-right" size={18} />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
