import { requireAdmin } from "@/lib/admin";
import { getCurrentRole } from "@/lib/roles";
import { getGamingOverview, getFinanceDashboard } from "@/lib/adminGaming";
import { getUnreadCount } from "@/lib/notifications";
import { getMyProfile } from "@/lib/queries";
import { AdminDashboardView } from "@/components/AdminDashboardView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin Dashboard · G2X" };

export default async function AdminDashboard() {
  await requireAdmin();
  const role = await getCurrentRole();
  const [overview, finance, unread, profile] = await Promise.all([
    getGamingOverview(),
    getFinanceDashboard(),
    getUnreadCount().catch(() => 0),
    getMyProfile().catch(() => null),
  ]);

  return (
    <AdminDashboardView
      superAdmin={role.isSuperAdmin}
      overview={overview}
      unread={unread}
      adminName={profile?.display_name ?? profile?.username ?? "Admin"}
      adminAvatar={profile?.avatar_url ?? null}
      revenue={{
        total: finance.totalRevenue,
        expenses: finance.totalExpenses,
        profit: finance.netProfit,
        points: finance.monthly.map((m) => m.revenue),
        labels: finance.monthly.map((m) => m.label),
      }}
    />
  );
}
