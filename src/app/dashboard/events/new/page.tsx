import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { EventWizard } from "@/components/events/event-wizard";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

export default async function NewEventPage() {
  const sessionUser = await requireUser();

  const categories = await prisma.eventCategory.findMany({
    where: {
      isHidden: false,
      OR: [{ isSystem: true }, { createdById: sessionUser.id }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="events" />

      <main className="flex-1 flex flex-col min-w-0">
        <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
          <EventWizard categories={categories} />
        </div>
      </main>
    </div>
  );
}
