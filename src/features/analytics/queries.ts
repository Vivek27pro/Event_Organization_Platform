import { prisma } from "@/lib/db";
import { can } from "@/lib/permissions";
import { calculateBudgetSummary } from "@/features/vendors/schemas";
import {
  AnalyticsDateRange,
  bucketTimestamps,
  calculateCheckInRate,
  calculateNoShowEstimate,
  DailyBucket,
  generateDailyBuckets,
  getDateRangeBounds,
} from "./calculations";
import { EventRole } from "@prisma/client";

export interface RegistrationsSectionData {
  headcountDaily: DailyBucket[];
  totalHeadcount: number;
  maxCapacity: number | null;
  capacityPercentage: number | null;
  statusCounts: {
    status: string;
    count: number;
    headcount: number;
  }[];
}

export interface TicketsSectionData {
  tiers: {
    id: string;
    name: string;
    capacity: number;
    soldCount: number;
    remaining: number;
  }[];
  ordersDaily: DailyBucket[];
  validTicketsCount: number;
  checkedInCount: number;
  checkInRatePercent: number;
  noShowCount: number | null;
  isEventEnded: boolean;
}

export interface FormsSectionData {
  forms: {
    id: string;
    title: string;
    responsesCount: number;
  }[];
  responsesDaily: DailyBucket[];
}

export interface TasksSectionData {
  statusCounts: Record<string, number>;
  totalTasks: number;
  overdueCount: number;
}

export interface VendorsBudgetSectionData {
  vendorStatusCounts: Record<string, number>;
  totalVendors: number;
  budgetSummary: {
    totalBudgetRupees: number;
    spentRupees: number;
    committedRupees: number;
    remainingRupees: number;
  };
  categories: {
    category: string;
    plannedRupees: number;
    spentRupees: number;
    committedRupees: number;
  }[];
}

export interface EventAnalyticsData {
  eventId: string;
  eventName: string;
  range: AnalyticsDateRange;
  timeZoneLabel: string;
  registrations: RegistrationsSectionData | null;
  tickets: TicketsSectionData | null;
  forms: FormsSectionData | null;
  tasks: TasksSectionData | null;
  vendorsBudget: VendorsBudgetSectionData | null;
}

export interface ComputeAnalyticsParams {
  eventId: string;
  role: EventRole | null;
  range?: AnalyticsDateRange;
  now?: Date;
}

/**
 * Computes event analytics data strictly filtered by role-based permissions.
 * Sections unauthorized for the given role are strictly returned as null.
 * Returns null if the role has no access to the Analytics module (e.g. VOLUNTEER or non-member).
 */
export async function computeEventAnalytics({
  eventId,
  role,
  range = "30d",
  now = new Date(),
}: ComputeAnalyticsParams): Promise<EventAnalyticsData | null> {
  // Role gate: OWNER, MANAGER, FINANCE, GUEST_MANAGER only
  const canAccessTab =
    role === "OWNER" ||
    role === "MANAGER" ||
    role === "FINANCE" ||
    role === "GUEST_MANAGER";

  if (!canAccessTab || !role) {
    return null;
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      name: true,
      createdAt: true,
      endsAt: true,
      maxCapacity: true,
      totalBudgetPaise: true,
    },
  });

  if (!event) {
    return null;
  }

  const bounds = getDateRangeBounds(range, event.createdAt, now);
  const buckets = generateDailyBuckets(bounds.start, bounds.end);
  const isEventEnded = Boolean(event.endsAt && new Date(event.endsAt).getTime() < now.getTime());

  // Section 1: Registrations (guests:view)
  let registrations: RegistrationsSectionData | null = null;
  if (can(role, "guests:view")) {
    const [guestsList, statusGroups] = await Promise.all([
      prisma.guest.findMany({
        where: {
          eventId,
          status: { in: ["CONFIRMED", "REGISTERED", "ATTENDED"] },
          createdAt: { gte: bounds.start, lte: bounds.end },
        },
        select: { createdAt: true, partySize: true },
      }),
      prisma.guest.groupBy({
        by: ["status"],
        where: { eventId },
        _count: { id: true },
        _sum: { partySize: true },
      }),
    ]);

    const headcountTimestamps: Date[] = [];
    for (const g of guestsList) {
      const size = g.partySize || 1;
      for (let i = 0; i < size; i++) {
        headcountTimestamps.push(g.createdAt);
      }
    }
    const headcountDaily = bucketTimestamps(headcountTimestamps, buckets);

    const totalHeadcount = statusGroups.reduce((acc, curr) => {
      if (curr.status === "CONFIRMED" || curr.status === "REGISTERED" || curr.status === "ATTENDED") {
        return acc + (curr._sum.partySize || curr._count.id);
      }
      return acc;
    }, 0);

    const capacityPercentage = event.maxCapacity
      ? Math.round((totalHeadcount / event.maxCapacity) * 100)
      : null;

    const statusCounts = statusGroups.map((g) => ({
      status: g.status,
      count: g._count.id,
      headcount: g._sum.partySize || g._count.id,
    }));

    registrations = {
      headcountDaily,
      totalHeadcount,
      maxCapacity: event.maxCapacity,
      capacityPercentage,
      statusCounts,
    };
  }

  // Section 2: Tickets & Check-In (tickets:view, excluding FINANCE who sees only budget/vendors)
  let tickets: TicketsSectionData | null = null;
  if (can(role, "tickets:view") && role !== "FINANCE") {
    const [ticketTypes, orders, checkedInCount, nonCancelledCount] = await Promise.all([
      prisma.ticketType.findMany({
        where: { eventId },
        select: {
          id: true,
          name: true,
          quantityTotal: true,
          _count: {
            select: {
              tickets: { where: { status: { not: "CANCELLED" } } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.order.findMany({
        where: {
          eventId,
          status: "COMPLETED",
          createdAt: { gte: bounds.start, lte: bounds.end },
        },
        select: { createdAt: true },
      }),
      prisma.ticket.count({
        where: { eventId, status: "USED" },
      }),
      prisma.ticket.count({
        where: { eventId, status: { not: "CANCELLED" } },
      }),
    ]);

    const tiers = ticketTypes.map((t) => ({
      id: t.id,
      name: t.name,
      capacity: t.quantityTotal,
      soldCount: t._count.tickets,
      remaining: Math.max(0, t.quantityTotal - t._count.tickets),
    }));

    const ordersDaily = bucketTimestamps(
      orders.map((o) => o.createdAt),
      buckets
    );

    const checkInRatePercent = calculateCheckInRate(checkedInCount, nonCancelledCount);
    const noShowCount = calculateNoShowEstimate(isEventEnded, nonCancelledCount, checkedInCount);

    tickets = {
      tiers,
      ordersDaily,
      validTicketsCount: nonCancelledCount,
      checkedInCount,
      checkInRatePercent,
      noShowCount,
      isEventEnded,
    };
  }

  // Section 3: Forms (forms:view)
  let forms: FormsSectionData | null = null;
  if (can(role, "forms:view")) {
    const [formList, responses] = await Promise.all([
      prisma.form.findMany({
        where: { eventId },
        select: {
          id: true,
          title: true,
          _count: { select: { responses: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.formResponse.findMany({
        where: {
          form: { eventId },
          submittedAt: { gte: bounds.start, lte: bounds.end },
        },
        select: { submittedAt: true },
      }),
    ]);

    const formsData = formList.map((f) => ({
      id: f.id,
      title: f.title,
      responsesCount: f._count.responses,
    }));

    const responsesDaily = bucketTimestamps(
      responses.map((r) => r.submittedAt),
      buckets
    );

    forms = {
      forms: formsData,
      responsesDaily,
    };
  }

  // Section 4: Tasks (OWNER/MANAGER only)
  let tasks: TasksSectionData | null = null;
  if (can(role, "tasks:view") && role !== "FINANCE" && role !== "GUEST_MANAGER") {
    const [taskGroups, overdueCount] = await Promise.all([
      prisma.task.groupBy({
        by: ["status"],
        where: { eventId },
        _count: { id: true },
      }),
      prisma.task.count({
        where: {
          eventId,
          status: { not: "COMPLETED" },
          deadline: { lt: now },
        },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      TODO: 0,
      IN_PROGRESS: 0,
      BLOCKED: 0,
      COMPLETED: 0,
    };
    let totalTasks = 0;

    for (const g of taskGroups) {
      statusCounts[g.status] = g._count.id;
      totalTasks += g._count.id;
    }

    tasks = {
      statusCounts,
      totalTasks,
      overdueCount,
    };
  }

  // Section 5: Vendors & Budget (budget:view & vendors:view)
  let vendorsBudget: VendorsBudgetSectionData | null = null;
  if (can(role, "budget:view") && can(role, "vendors:view")) {
    const [vendorGroups, vendors, expenses, plans] = await Promise.all([
      prisma.vendor.groupBy({
        by: ["status"],
        where: { eventId },
        _count: { id: true },
      }),
      prisma.vendor.findMany({
        where: { eventId },
        select: { budgetCategory: true, costPaise: true, paidPaise: true, status: true },
      }),
      prisma.expense.findMany({
        where: { eventId },
        select: { category: true, amountPaise: true },
      }),
      prisma.budgetPlan.findMany({
        where: { eventId },
        select: { category: true, plannedPaise: true },
      }),
    ]);

    const vendorStatusCounts: Record<string, number> = {
      CONTACTED: 0,
      QUOTED: 0,
      CONFIRMED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    let totalVendors = 0;

    for (const vg of vendorGroups) {
      vendorStatusCounts[vg.status] = vg._count.id;
      totalVendors += vg._count.id;
    }

    const summary = calculateBudgetSummary({
      totalBudgetPaise: event.totalBudgetPaise,
      budgetPlans: plans,
      vendors,
      expenses,
    });

    vendorsBudget = {
      vendorStatusCounts,
      totalVendors,
      budgetSummary: {
        totalBudgetRupees: Math.round(summary.totalBudgetPaise / 100),
        spentRupees: Math.round(summary.spentPaise / 100),
        committedRupees: Math.round(summary.committedPaise / 100),
        remainingRupees: Math.round(summary.remainingPaise / 100),
      },
      categories: Object.values(summary.categories).map((c) => ({
        category: c.category,
        plannedRupees: Math.round(c.plannedPaise / 100),
        spentRupees: Math.round(c.spentPaise / 100),
        committedRupees: Math.round(c.committedPaise / 100),
      })),
    };
  }

  return {
    eventId: event.id,
    eventName: event.name,
    range,
    timeZoneLabel: "UTC",
    registrations,
    tickets,
    forms,
    tasks,
    vendorsBudget,
  };
}
