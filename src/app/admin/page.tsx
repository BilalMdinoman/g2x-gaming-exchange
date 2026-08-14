import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { getPlatformRevenue } from "@/lib/payouts";
import { formatNaira } from "@/lib/format";
import { Icon, type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

export default async function AdminHome() {
  await requireAdmin();
  const supabase = await createClient();

  const [pendingListings, underReview, openDisputes, totalOrders, waitingSupport, revenue] = await Promise.all([
    supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "PENDING_REVIEW"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "PAYMENT_UNDER_REVIEW"),
    supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("support_chats").select("id", { count: "exact", head: true }).eq("status", "waiting_human"),
    getPlatformRevenue(),
  ]);

  const cards = [
    { label: "Listings to review", value: pendingListings.count ?? 0, href: "/admin/listings", accent: "text-pending" },
    { label: "Payments to verify", value: underReview.count ?? 0, href: "/admin/payments", accent: "text-pending" },
    { label: "Open disputes", value: openDisputes.count ?? 0, href: "/admin/disputes", accent: openDisputes.count ? "text-danger" : "text-navy" },
    { label: "Support waiting", value: waitingSupport.count ?? 0, href: "/admin/support", accent: waitingSupport.count ? "text-pending" : "text-navy" },
  ];

  const sections: { label: string; desc: string; href: string; icon: IconName }[] = [
    { label: "Review Listings", desc: "Approve or reject pending listings", href: "/admin/listings", icon: "tag" },
    { label: "Verify Payments", desc: "Confirm manual payments received", href: "/admin/payments", icon: "card" },
    { label: "Resolve Disputes", desc: "Refund buyers or release to sellers", href: "/admin/disputes", icon: "scale" },
    { label: "Live Support", desc: "Chat with customers who need a human", href: "/admin/support", icon: "bell" },
    { label: "Seller Payouts", desc: "Track earnings & record payouts", href: "/admin/payouts", icon: "coin" },
    { label: "Payment Settings", desc: "Bank details & commission", href: "/admin/settings", icon: "gear" },
  ];

  return (
    <div className="bg-surface min-h-[70vh]">
      <div className="border-b border-slate-100 bg-navy text-white">
        <div className="container-content py-8">
          <span className="badge bg-white/10 text-white">Admin</span>
          <h1 className="mt-2 text-2xl font-bold">Admin dashboard</h1>
          <p className="mt-1 text-sm text-white/60">
            Review listings, verify payments and configure the platform.
          </p>
        </div>
      </div>

      <div className="container-content py-8">
        {/* Platform earnings — G2X's profit across all completed sales */}
        <div className="card mb-8 overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-brand/15 to-transparent px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/15 text-success">
                <Icon name="coin" size={20} />
              </span>
              <div>
                <h2 className="font-semibold text-navy">Platform earnings</h2>
                <p className="text-xs text-slate-500">
                  Your G2X commission from {revenue.completedSales} completed sale
                  {revenue.completedSales === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-slate-500">Total profit</p>
              <p className="text-2xl font-extrabold text-success">
                {formatNaira(revenue.platformProfit)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-white/10 sm:grid-cols-4 sm:divide-x">
            {[
              { label: "Gross sales volume", value: revenue.grossVolume, note: "what buyers paid" },
              { label: "Paid to sellers", value: revenue.paidOut, note: "payouts sent" },
              { label: "Owed to sellers", value: revenue.outstanding, note: "still to pay out" },
              { label: "Platform profit", value: revenue.platformProfit, note: "G2X keeps" },
            ].map((s) => (
              <div key={s.label} className="px-6 py-4">
                <p className="text-lg font-bold text-navy">{formatNaira(s.value)}</p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">{s.label}</p>
                <p className="text-[11px] text-slate-400">{s.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cards.map((c) => (
            <Link key={c.label} href={c.href} className="card p-5 transition hover:shadow-card-hover">
              <p className={`text-3xl font-extrabold ${c.accent}`}>{c.value}</p>
              <p className="mt-1 text-sm text-slate-500">{c.label}</p>
            </Link>
          ))}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <Link key={s.label} href={s.href} className="card flex items-center gap-4 p-5 transition hover:shadow-card-hover">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand-light">
                <Icon name={s.icon} size={20} />
              </span>
              <div>
                <h3 className="font-semibold text-navy">{s.label}</h3>
                <p className="text-sm text-slate-500">{s.desc}</p>
              </div>
              <span className="ml-auto text-brand-light"><Icon name="arrow-right" size={18} /></span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
