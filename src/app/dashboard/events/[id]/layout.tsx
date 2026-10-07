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
          <WorkspaceHeader event={event} userRole={role} />
          <WorkspaceTabs eventId={event.id} userRole={role} />
          <div className="mt-2">{children}</div>
        </div>
      </main>
    </div>
  );
}
