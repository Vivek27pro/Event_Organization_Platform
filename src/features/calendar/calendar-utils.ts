import { formatINR } from "@/features/vendors/schemas";

export type CalendarItemType = "EVENT" | "TASK" | "SCHEDULE" | "VENDOR_PAYMENT";

export interface CalendarItem {
  id: string;
  title: string;
  type: CalendarItemType;
  date: Date | string; // ISO string or Date
  eventId: string;
  eventName: string;
  status?: string;
  isOverdue?: boolean;
  location?: string | null;
  speaker?: string | null;
  href: string;
}

export interface EventWithCalendarRelations {
  id: string;
  name: string;
  status: string;
  startsAt: Date | string | null;
  userRole: string; // OWNER, MANAGER, VOLUNTEER, FINANCE, GUEST_MANAGER
  tasks?: Array<{
    id: string;
    title: string;
    status: string;
    deadline: Date | string | null;
  }>;
  scheduleItems?: Array<{
    id: string;
    title: string;
    startsAt: Date | string;
    endsAt?: Date | string | null;
    location?: string | null;
    speaker?: string | null;
  }>;
  vendors?: Array<{
    id: string;
    name: string;
    costPaise: number;
    paidPaise: number;
    paymentDueDate: Date | string | null;
    status: string;
  }>;
}

/**
 * Pure function: Builds a consolidated list of calendar items from events the user has access to.
 * Includes:
 * - Event start dates
 * - Task deadlines (for events where user has task:read access)
 * - Schedule items (for events where user is a member)
 * - Vendor payment due dates (for events where user has vendor access: OWNER, MANAGER, FINANCE)
 */
export function buildCalendarItems(
  events: EventWithCalendarRelations[],
  now: Date = new Date()
): CalendarItem[] {
  const items: CalendarItem[] = [];

  for (const evt of events) {
    // 1. Event Date
    if (evt.startsAt) {
      items.push({
        id: `event-${evt.id}`,
        title: evt.name,
        type: "EVENT",
        date: evt.startsAt,
        eventId: evt.id,
        eventName: evt.name,
        status: evt.status,
        href: `/dashboard/events/${evt.id}`,
      });
    }

    // 2. Task Deadlines (any member can view tasks in Phase 3A/3B)
    if (evt.tasks && evt.tasks.length > 0) {
      for (const task of evt.tasks) {
        if (task.deadline) {
          const isOverdue =
            task.status !== "COMPLETED" &&
            new Date(task.deadline).getTime() < now.getTime();

          items.push({
            id: `task-${task.id}`,
            title: task.title,
            type: "TASK",
            date: task.deadline,
            eventId: evt.id,
            eventName: evt.name,
            status: task.status,
            isOverdue,
            href: `/dashboard/events/${evt.id}/tasks`,
          });
        }
      }
    }

    // 3. Schedule Items (any member can view schedule)
    if (evt.scheduleItems && evt.scheduleItems.length > 0) {
      for (const item of evt.scheduleItems) {
        items.push({
          id: `schedule-${item.id}`,
          title: item.title,
          type: "SCHEDULE",
          date: item.startsAt,
          eventId: evt.id,
          eventName: evt.name,
          location: item.location || null,
          speaker: item.speaker || null,
          href: `/dashboard/events/${evt.id}/schedule`,
        });
      }
    }

    // 4. Vendor Payment Due Dates
    // Only users with vendor access (OWNER, MANAGER, FINANCE) see them.
    // Show nothing for fully paid or CANCELLED vendors.
    const canSeeVendors =
      evt.userRole === "OWNER" ||
      evt.userRole === "MANAGER" ||
      evt.userRole === "FINANCE";

    if (canSeeVendors && evt.vendors && evt.vendors.length > 0) {
      for (const vendor of evt.vendors) {
        if (
          vendor.paymentDueDate &&
          vendor.status !== "CANCELLED" &&
          vendor.costPaise > 0 &&
          vendor.paidPaise < vendor.costPaise
        ) {
          const isOverdue =
            new Date(vendor.paymentDueDate).getTime() < now.getTime();
          const remainingPaise = vendor.costPaise - vendor.paidPaise;

          items.push({
            id: `vendor-${vendor.id}`,
            title: `Payment: ${vendor.name} (${formatINR(remainingPaise)})`,
            type: "VENDOR_PAYMENT",
            date: vendor.paymentDueDate,
            eventId: evt.id,
            eventName: evt.name,
            status: isOverdue ? "OVERDUE" : "DUE",
            isOverdue,
            href: `/dashboard/events/${evt.id}/vendors`,
          });
        }
      }
    }
  }

  // Sort chronologically
  return items.sort((a, b) => {
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });
}

export interface CalendarGridDay {
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  monthIndex: number;
  year: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Pure function: Generates a complete 35 or 42 day month grid for a given year & monthIndex (0 = Jan).
 * Correctly accounts for leap years, days in month, and months starting on Sunday.
 */
export function generateMonthGrid(
  year: number,
  monthIndex: number,
  today: Date = new Date()
): CalendarGridDay[] {
  const todayKey = today.toISOString().slice(0, 10);

  // Total days in target month
  const totalDays = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  // First day of target month (0 = Sun, 1 = Mon, ... 6 = Sat)
  const firstDayOfWeek = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();

  // Days in previous month
  const prevMonthTotalDays = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();

  const grid: CalendarGridDay[] = [];

  // 1. Previous month padding (if first day is not Sunday)
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const dayNumber = prevMonthTotalDays - i;
    const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
    const prevYear = monthIndex === 0 ? year - 1 : year;
    const dateKey = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;

    grid.push({
      dateKey,
      dayNumber,
      monthIndex: prevMonth,
      year: prevYear,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  // 2. Current month days
  for (let day = 1; day <= totalDays; day++) {
    const dateKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    grid.push({
      dateKey,
      dayNumber: day,
      monthIndex,
      year,
      isCurrentMonth: true,
      isToday: dateKey === todayKey,
    });
  }

  // 3. Next month padding to fill out complete 7-day rows (up to 35 or 42)
  const totalCellsNeeded = grid.length <= 35 ? 35 : 42;
  const nextMonthPadding = totalCellsNeeded - grid.length;

  for (let day = 1; day <= nextMonthPadding; day++) {
    const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;
    const nextYear = monthIndex === 11 ? year + 1 : year;
    const dateKey = `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    grid.push({
      dateKey,
      dayNumber: day,
      monthIndex: nextMonth,
      year: nextYear,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  return grid;
}

/**
 * Pure function: Groups calendar items by YYYY-MM-DD dateKey.
 */
export function groupCalendarItemsByDate(
  items: CalendarItem[]
): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();

  for (const item of items) {
    const dateKey = new Date(item.date).toISOString().slice(0, 10);
    const existing = map.get(dateKey) || [];
    existing.push(item);
    map.set(dateKey, existing);
  }

  return map;
}
