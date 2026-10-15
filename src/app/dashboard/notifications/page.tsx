import { Metadata } from "next";
import { requireUser } from "@/lib/permissions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { getNotificationsListAction } from "@/features/notifications/actions";
import { NotificationsListClient } from "@/components/notifications/notifications-list-client";

export const metadata: Metadata = {
  title: "Notifications | Event Platform",
  description: "View and manage your activity alerts, reminders, and team updates.",
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; filter?: "all" | "unread"; eventId?: string }>;
}) {
  await requireUser();
  const params = await searchParams;

  const page = params.page ? parseInt(params.page, 10) : 1;
  const filter = params.filter === "unread" ? "unread" : "all";
  const eventId = params.eventId || "all";

  const initialData = await getNotificationsListAction({
    page,
    filter,
    eventId: eventId === "all" ? undefined : eventId,
  });

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="notifications" />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Notifications</h1>
            <p className="text-xs text-muted-foreground">
              Event updates, team activity, and reminder notifications
            </p>
          </div>
        </header>

        <div className="p-6 md:p-8 max-w-6xl w-full mx-auto">
          <NotificationsListClient initialData={initialData} />
        </div>
      </main>
    </div>
  );
}
