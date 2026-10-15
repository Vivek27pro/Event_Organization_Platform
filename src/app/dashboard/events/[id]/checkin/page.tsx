import { notFound } from "next/navigation";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { checkEventDayStatus } from "@/features/checkin/schemas";
import { CheckInDashboard } from "@/components/checkin/checkin-dashboard";

interface CheckInPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventCheckInPage({ params }: CheckInPageProps) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { event, role } = eventData;

  // Role check: Only OWNER, MANAGER, GUEST_MANAGER, and VOLUNTEER can access check-in
  if (!can(sessionUser, "checkin:tickets", event)) {
    notFound();
  }

  const isOwnerOrManager = can(sessionUser, "checkin:undo", event);
  const canCheckInGuests = can(sessionUser, "checkin:guests", event);

  const dayStatus = checkEventDayStatus(event);

  // Fetch initial counters & recent check-ins
  const [totalTickets, checkedInTickets, attendedGuests, recentTickets] = await Promise.all([
    prisma.ticket.count({
      where: {
        eventId: event.id,
        status: { not: "CANCELLED" },
      },
    }),
    prisma.ticket.count({
      where: {
        eventId: event.id,
        status: "USED",
      },
    }),
    prisma.guest.count({
      where: {
        eventId: event.id,
        status: "ATTENDED",
      },
    }),
    prisma.ticket.findMany({
      where: {
        eventId: event.id,
        status: "USED",
      },
      orderBy: { checkedInAt: "desc" },
      take: 20,
      select: {
        id: true,
        holderName: true,
        checkedInAt: true,
        ticketType: { select: { name: true } },
        checkedInBy: { select: { name: true, email: true } },
      },
    }),
  ]);

  const initialCounters = {
    totalTickets,
    checkedInTickets,
    attendedGuests,
    recentCheckIns: recentTickets.map((t) => ({
      id: t.id,
      holderName: t.holderName,
      ticketTypeName: t.ticketType.name,
      checkedInAt: t.checkedInAt,
      staffName: t.checkedInBy?.name || "Staff member",
    })),
  };

  return (
    <CheckInDashboard
      eventId={event.id}
      eventName={event.name}
      userRole={role}
      isOwnerOrManager={isOwnerOrManager}
      canCheckInGuests={canCheckInGuests}
      isEventCancelled={dayStatus.isCancelled}
      isNotTodayWarning={dayStatus.isNotToday}
      eventWarningMessage={dayStatus.message}
      initialCounters={initialCounters}
    />
  );
}
