import { notFound } from "next/navigation";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { ScheduleView } from "@/components/schedule/schedule-view";

interface SchedulePageProps {
  params: Promise<{ id: string }>;
}

export default async function EventSchedulePage({ params }: SchedulePageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event, role } = eventData;

  const scheduleItems = await prisma.scheduleItem.findMany({
    where: { eventId: event.id },
    orderBy: [
      { startsAt: "asc" },
      { sortOrder: "asc" },
      { createdAt: "asc" },
    ],
  });

  return (
    <ScheduleView
      eventId={event.id}
      eventStartsAt={event.startsAt}
      eventEndsAt={event.endsAt}
      items={scheduleItems}
      currentUserRole={role}
    />
  );
}
