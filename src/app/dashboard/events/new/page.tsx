import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { EventWizard } from "@/components/events/event-wizard";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { extractTemplateWizardPrefill } from "@/features/templates/registry";

interface NewEventPageProps {
  searchParams?: Promise<{ template?: string }>;
}

export default async function NewEventPage({ searchParams }: NewEventPageProps) {
  const sessionUser = await requireUser();
  const resolvedParams = searchParams ? await searchParams : {};
  const templatePrefill = extractTemplateWizardPrefill(resolvedParams.template);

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
          <EventWizard categories={categories} templatePrefill={templatePrefill} />
        </div>
      </main>
    </div>
  );
}
