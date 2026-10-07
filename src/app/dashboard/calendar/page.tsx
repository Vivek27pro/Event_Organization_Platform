import { requireUser, can, getUserEventRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { CalendarView } from "@/components/calendar/calendar-view";
import {
  buildCalendarItems,
  type EventWithCalendarRelations,
} from "@/features/calendar/calendar-utils";

export default async function MasterCalendarPage() {
  const sessionUser = await requireUser();

  // Fetch only events where the user is an owner or member (Never leak other users' events)
  const userEvents = await prisma.event.findMany({
    where: {
      OR: [
        { ownerId: sessionUser.id },
        { members: { some: { userId: sessionUser.id } } },
      ],
    },
    include: {
      members: true,
      tasks: true,
      scheduleItems: true,
      vendors: true,
    },
    orderBy: { startsAt: "asc" },
  });

  // Prepare events and filter nested items by user's permission
  const eventsWithRelations: EventWithCalendarRelations[] = userEvents.map((evt) => {
    const role = getUserEventRole(sessionUser.id, evt) || "VOLUNTEER";

    const canViewTasks = can(sessionUser, "task:read", evt);
    const canViewSchedule = can(sessionUser, "schedule:read", evt);
    const canViewVendors = can(sessionUser, "vendor:read", evt);

    return {
      id: evt.id,
      name: evt.name,
      status: evt.status,
      startsAt: evt.startsAt,
      userRole: role,
      tasks: canViewTasks ? evt.tasks : [],
      scheduleItems: canViewSchedule ? evt.scheduleItems : [],
      vendors: canViewVendors ? evt.vendors : [],
    };
  });

  const calendarItems = buildCalendarItems(eventsWithRelations, new Date());

  const eventOptions = userEvents.map((e) => ({
    id: e.id,
    name: e.name,
  }));

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar activeTab="calendar" />

      <main className="flex-1 flex flex-col min-w-0">
        <div className="p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto">
          <CalendarView items={calendarItems} events={eventOptions} />
        </div>
      </main>
    </div>
  );
}
