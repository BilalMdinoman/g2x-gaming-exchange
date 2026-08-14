import { DashboardHeader, EmptyState } from "@/components/DashboardHeader";
import { NotificationList } from "@/components/NotificationList";
import { getMyNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const items = await getMyNotifications();

  return (
    <div className="bg-surface min-h-[70vh]">
      <DashboardHeader
        title="Notifications"
        subtitle="Updates about your listings, orders and account."
      />
      <div className="container-content py-8">
        {items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="You're all caught up"
            body="Notifications about approvals, orders and payments will show here."
          />
        ) : (
          <NotificationList items={items} />
        )}
      </div>
    </div>
  );
}
