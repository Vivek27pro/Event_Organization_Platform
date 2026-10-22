import { notFound } from "next/navigation";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { WorkspaceHeader } from "@/components/events/workspace-header";
import { WorkspaceTabs } from "@/components/events/workspace-tabs";

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default async function WorkspaceLayout({
  children,
  params,
}: WorkspaceLayoutProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event, role } = eventData;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="events" />

      <main className="flex-1 flex flex-col min-w-0">
        <div className="p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto">
          {event.suspendedAt && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-3 shadow-xs"
            >
              <div className="w-2 h-2 rounded-full bg-destructive mt-1.5 shrink-0 animate-pulse" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-foreground">
                  This event was suspended by platform administrators.
                </p>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Public access, new registrations, and door check-in are temporarily paused. Team members can continue reviewing internal event data. For assistance or appeals, please contact support.
                </p>
              </div>
            </div>
          )}

          <WorkspaceHeader event={event} userRole={role} />
          <WorkspaceTabs eventId={event.id} userRole={role} />
          <div className="mt-2">{children}</div>
        </div>
      </main>
    </div>
  );
}
