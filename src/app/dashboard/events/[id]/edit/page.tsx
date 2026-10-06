import { notFound } from "next/navigation";
import { requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { EventWizard } from "@/components/events/event-wizard";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import type { EventFormInput } from "@/features/events/schemas";

interface EditEventPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditEventPage({ params }: EditEventPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      category: true,
      members: true,
    },
  });

  if (!event) {
    notFound();
  }

  // Security: only creator/owner can edit
  const isOwner =
    event.ownerId === sessionUser.id ||
    event.members.some((m) => m.userId === sessionUser.id && m.role === "OWNER");

  if (!isOwner) {
    notFound();
  }

  const categories = await prisma.eventCategory.findMany({
    where: {
      OR: [{ isSystem: true }, { createdById: sessionUser.id }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });

  // Format dates for input fields (YYYY-MM-DD and HH:mm)
  let startDate = "";
  let startTime = "";
  if (event.startsAt) {
    const iso = event.startsAt.toISOString();
    startDate = iso.substring(0, 10);
    startTime = iso.substring(11, 16);
  }

  let endDate = "";
  let endTime = "";
  if (event.endsAt) {
    const iso = event.endsAt.toISOString();
    endDate = iso.substring(0, 10);
    endTime = iso.substring(11, 16);
  }

  const initialData: Partial<EventFormInput> = {
    id: event.id,
    name: event.name,
    categoryId: event.categoryId,
    description: event.description || "",
    bannerUrl: event.bannerUrl || "",
    mode: event.mode,
    startDate,
    startTime,
    endDate,
    endTime,
    venueName: event.venueName || "",
    address: event.address || "",
    meetingUrl: event.meetingUrl || "",
    expectedAttendees: event.expectedAttendees || undefined,
    maxCapacity: event.maxCapacity || undefined,
    ageGroup: event.ageGroup || "",
    visibility: event.visibility,
    requirementsText: event.requirementsText || "",
    totalBudgetRupees:
      event.totalBudgetPaise != null ? event.totalBudgetPaise / 100 : undefined,
    paymentType: event.paymentType,
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="events" />

      <main className="flex-1 flex flex-col min-w-0">
        <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
          <EventWizard
            initialData={initialData}
            categories={categories}
            isEditing={true}
          />
        </div>
      </main>
    </div>
  );
}
