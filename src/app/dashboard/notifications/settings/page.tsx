import { Metadata } from "next";
import { requireUser } from "@/lib/permissions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { getNotificationPreferencesAction } from "@/features/notifications/actions";
import { NotificationPreferencesClient } from "@/components/notifications/notification-preferences-client";

export const metadata: Metadata = {
  title: "Notification Settings | Event Platform",
  description: "Configure your in-app notification preferences.",
};

export default async function NotificationSettingsPage() {
  await requireUser();
  const { preferences } = await getNotificationPreferencesAction();

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="notifications" />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/40 backdrop-blur-sm px-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Notification Preferences</h1>
            <p className="text-xs text-muted-foreground">
              Customize categories for in-app delivery
            </p>
          </div>
        </header>

        <div className="p-6 md:p-8 max-w-5xl w-full mx-auto">
          <NotificationPreferencesClient initialPreferences={preferences} />
        </div>
      </main>
    </div>
  );
}
