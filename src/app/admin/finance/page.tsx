import { requireAdmin } from "@/lib/admin";
import { getFinanceDashboard } from "@/lib/adminGaming";
import { FinanceDashboardView } from "@/components/FinanceDashboardView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Finance · Admin" };

export default async function AdminFinancePage() {
  await requireAdmin();
  const f = await getFinanceDashboard();
  return <FinanceDashboardView f={f} />;
}
