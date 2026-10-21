import { prisma } from "@/lib/db";
import { ReadinessFacts } from "./types";
import { SAFETY_TASK_KEYWORDS, PARKING_TRANSPORT_KEYWORDS } from "./catalog";

/**
 * Builds non-sensitive readiness facts via efficient database aggregations.
 * Strictly avoids loading attendee names, guest emails, phone numbers, or payment tokens.
 */
export async function buildEventReadinessFacts(
  eventId: string,
  now: Date = new Date()
): Promise<ReadinessFacts | null> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      name: true,
      status: true,
      mode: true,
      startsAt: true,
      description: true,
      bannerUrl: true,
      contactEmail: true,
      venueName: true,
      address: true,
      meetingUrl: true,
      maxCapacity: true,
      expectedAttendees: true,
      totalBudgetPaise: true,
      paymentType: true,
      visibility: true,
      rsvpEnabled: true,
      category: {
        select: {
          slug: true,
          name: true,
        },
      },
    },
  });

  if (!event) return null;

  // Run aggregations concurrently without full row payloads
  const [
    totalTasksCount,
    overdueTasksCount,
    scheduleItemsCount,
    guestsCount,
    confirmedVendors,
    overdueVendorPayment,
    budgetAggregate,
    publishedFormsCount,
    activeTicketTypesCount,
    totalTicketTypesCount,
    documentsCount,
    safetyDocumentsCount,
    teamMembersCount,
    checkinStaffCount,
    safetyTasksCount,
    parkingTasksCount,
  ] = await Promise.all([
    // 1. Total tasks
    prisma.task.count({
      where: { eventId },
    }),

    // 2. Overdue tasks (deadline in past and not DONE)
    prisma.task.count({
      where: {
        eventId,
        deadline: { lt: now },
        status: { not: "COMPLETED" },
      },
    }),

    // 3. Schedule items
    prisma.scheduleItem.count({
      where: { eventId },
    }),

    // 4. Guests count
    prisma.guest.count({
      where: { eventId },
    }),

    // 5. Confirmed/Completed vendors
    prisma.vendor.findMany({
      where: {
        eventId,
        status: { in: ["CONFIRMED", "COMPLETED"] },
      },
      select: { serviceType: true },
    }),

    // 6. Overdue vendor payments (paymentDueDate < now and paidPaise < costPaise)
    prisma.vendor.findFirst({
      where: {
        eventId,
        paymentDueDate: { lt: now },
        status: { not: "CANCELLED" },
        paidPaise: { lt: prisma.vendor.fields.costPaise },
      },
      select: { id: true },
    }),

    // 7. Budget planned amount sum
    prisma.budgetPlan.aggregate({
      where: { eventId },
      _sum: { plannedPaise: true },
    }),

    // 8. Published custom forms
    prisma.form.count({
      where: { eventId, status: "PUBLISHED" },
    }),

    // 9. Active ticket tiers
    prisma.ticketType.count({
      where: { eventId, isActive: true },
    }),

    // 10. Total ticket tiers (to know if tickets exist)
    prisma.ticketType.count({
      where: { eventId },
    }),

    // 11. Documents count
    prisma.document.count({
      where: { eventId },
    }),

    // 12. Safety documents (PLAN or PERMIT category)
    prisma.document.count({
      where: {
        eventId,
        category: { in: ["PLAN", "PERMIT"] },
      },
    }),

    // 13. Team members count
    prisma.eventMember.count({
      where: { eventId },
    }),

    // 14. Check-in staff count (non-owner members who can check in)
    prisma.eventMember.count({
      where: {
        eventId,
        role: { in: ["MANAGER", "GUEST_MANAGER", "VOLUNTEER"] },
      },
    }),

    // 15. Safety tasks count (keywords)
    prisma.task.count({
      where: {
        eventId,
        OR: SAFETY_TASK_KEYWORDS.map((kw) => ({
          title: { contains: kw, mode: "insensitive" },
        })),
      },
    }),

    // 16. Parking/transport tasks count (keywords)
    prisma.task.count({
      where: {
        eventId,
        OR: PARKING_TRANSPORT_KEYWORDS.map((kw) => ({
          title: { contains: kw, mode: "insensitive" },
        })),
      },
    }),
  ]);

  const coveredServiceTypes = Array.from(
    new Set(confirmedVendors.map((v) => v.serviceType.toString()))
  );

  let daysToStart: number | null = null;
  if (event.startsAt) {
    const msDiff = event.startsAt.getTime() - now.getTime();
    daysToStart = Math.ceil(msDiff / (1000 * 60 * 60 * 24));
  }

  const plannedBudgetPaise = budgetAggregate._sum.plannedPaise || 0;
  const totalBudgetPaise = event.totalBudgetPaise || 0;

  return {
    id: event.id,
    name: event.name,
    status: event.status,
    mode: event.mode,
    categorySlug: event.category?.slug || "",
    categoryName: event.category?.name || "General Event",
    isPaid: event.paymentType === "PAID",
    isPublic: event.visibility === "PUBLIC",
    daysToStart,
    hasStartsAt: Boolean(event.startsAt),
    startsAt: event.startsAt,
    hasDescription: Boolean(event.description && event.description.trim().length > 0),
    hasBanner: Boolean(event.bannerUrl && event.bannerUrl.trim().length > 0),
    hasContactEmail: Boolean(event.contactEmail && event.contactEmail.trim().length > 0),
    hasVenue: Boolean(event.venueName && event.venueName.trim().length > 0),
    hasAddress: Boolean(event.address && event.address.trim().length > 0),
    hasMeetingUrl: Boolean(event.meetingUrl && event.meetingUrl.trim().length > 0),
    hasMaxCapacity: Boolean(event.maxCapacity && event.maxCapacity > 0),
    hasTotalBudget: Boolean(totalBudgetPaise > 0),
    totalTasksCount,
    overdueTasksCount,
    scheduleItemsCount,
    guestsCount,
    confirmedVendorsCount: confirmedVendors.length,
    coveredVendorServiceTypes: coveredServiceTypes,
    publishedFormsCount,
    rsvpEnabled: event.rsvpEnabled,
    activeTicketTypesCount,
    documentsCount,
    safetyDocumentsCount,
    hasSafetyTask: safetyTasksCount > 0,
    hasParkingTransport: parkingTasksCount > 0,
    teamMembersCount,
    checkinStaffCount,
    expectedAttendees: event.expectedAttendees || 0,
    plannedBudgetPaise,
    totalBudgetPaise,
    hasOverdueVendorPayment: Boolean(overdueVendorPayment),
    hasTickets: totalTicketTypesCount > 0,
  };
}
