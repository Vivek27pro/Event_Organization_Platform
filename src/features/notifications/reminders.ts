import { prisma } from "@/lib/db";
import { dispatchNotification } from "./service";

export interface ReminderJobResult {
  processed: {
    eventTomorrowCount: number;
    taskDueSoonCount: number;
    taskOverdueCount: number;
    vendorDueSoonCount: number;
    vendorOverdueCount: number;
    formDigestCount: number;
  };
  cleaned: {
    readNotificationsDeleted: number;
    oldNotificationsDeleted: number;
    expiredTokensDeleted: number;
  };
}

/**
 * Format a Date to YYYY-MM-DD for deterministic dedupeKey generation.
 */
export function formatYyyyMmDd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Pure check: is event starting within 20 to 28 hours?
 */
export function isEventStartingTomorrow(startsAt: Date | null, now: Date): boolean {
  if (!startsAt) return false;
  const diffMs = startsAt.getTime() - now.getTime();
  const minMs = 20 * 60 * 60 * 1000;
  const maxMs = 28 * 60 * 60 * 1000;
  return diffMs >= minMs && diffMs <= maxMs;
}

/**
 * Pure check: is task due within next 24 hours?
 */
export function isTaskDueSoon(deadline: Date | null, now: Date): boolean {
  if (!deadline) return false;
  const diffMs = deadline.getTime() - now.getTime();
  return diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000;
}

/**
 * Pure check: is task overdue?
 */
export function isTaskOverdue(deadline: Date | null, now: Date): boolean {
  if (!deadline) return false;
  return deadline.getTime() < now.getTime();
}

/**
 * Pure check: is vendor payment due within 3 days (72 hours)?
 */
export function isVendorPaymentDueSoon(paymentDueDate: Date | null, now: Date): boolean {
  if (!paymentDueDate) return false;
  const diffMs = paymentDueDate.getTime() - now.getTime();
  return diffMs >= 0 && diffMs <= 72 * 60 * 60 * 1000;
}

/**
 * Pure check: is vendor payment overdue?
 */
export function isVendorPaymentOverdue(paymentDueDate: Date | null, now: Date): boolean {
  if (!paymentDueDate) return false;
  return paymentDueDate.getTime() < now.getTime();
}

/**
 * Runs the reminder engine and retention cleanup.
 * Designed to be strictly idempotent via dedupeKey constraints.
 */
export async function runReminders(now: Date = new Date()): Promise<ReminderJobResult> {
  const result: ReminderJobResult = {
    processed: {
      eventTomorrowCount: 0,
      taskDueSoonCount: 0,
      taskOverdueCount: 0,
      vendorDueSoonCount: 0,
      vendorOverdueCount: 0,
      formDigestCount: 0,
    },
    cleaned: {
      readNotificationsDeleted: 0,
      oldNotificationsDeleted: 0,
      expiredTokensDeleted: 0,
    },
  };

  const todayStr = formatYyyyMmDd(now);
  const PAGE_SIZE = 200;

  // 1. EVENT_STARTS_TOMORROW
  // PUBLISHED events starting in 20 to 28 hours
  const minStart = new Date(now.getTime() + 20 * 60 * 60 * 1000);
  const maxStart = new Date(now.getTime() + 28 * 60 * 60 * 1000);

  const upcomingEvents = await prisma.event.findMany({
    where: {
      status: "PUBLISHED",
      startsAt: {
        gte: minStart,
        lte: maxStart,
      },
    },
    select: { id: true, name: true },
    take: PAGE_SIZE,
  });

  for (const event of upcomingEvents) {
    const dedupeKey = `event-tomorrow:${event.id}`;
    await dispatchNotification("EVENT_STARTS_TOMORROW", {
      eventId: event.id,
      eventName: event.name,
      dedupeKey,
    });
    result.processed.eventTomorrowCount++;
  }

  // Active event filter for tasks and vendors:
  // Not CANCELLED or COMPLETED, and event has not ended yet
  const activeEventFilter = {
    status: { in: ["PUBLISHED", "DRAFT"] as ("PUBLISHED" | "DRAFT")[] },
    OR: [{ endsAt: null }, { endsAt: { gte: now } }],
  };

  // 2. TASK_DUE_SOON
  // Tasks not COMPLETED with deadline in the next 24 hours
  const dueSoonDeadlineMax = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const dueSoonTasks = await prisma.task.findMany({
    where: {
      status: { not: "COMPLETED" },
      deadline: {
        gte: now,
        lte: dueSoonDeadlineMax,
      },
      assigneeId: { not: null },
      event: activeEventFilter,
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      eventId: true,
      event: { select: { name: true } },
    },
    take: PAGE_SIZE,
  });

  for (const task of dueSoonTasks) {
    const dedupeKey = `task-due:${task.id}:${todayStr}`;
    await dispatchNotification("TASK_DUE_SOON", {
      eventId: task.eventId,
      eventName: task.event.name,
      taskTitle: task.title,
      assigneeId: task.assigneeId || undefined,
      dedupeKey,
    });
    result.processed.taskDueSoonCount++;
  }

  // 3. TASK_OVERDUE
  // Tasks not COMPLETED with deadline < now, once per task
  const overdueTasks = await prisma.task.findMany({
    where: {
      status: { not: "COMPLETED" },
      deadline: { lt: now },
      event: activeEventFilter,
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      eventId: true,
      event: { select: { name: true } },
    },
    take: PAGE_SIZE,
  });

  for (const task of overdueTasks) {
    const dedupeKey = `task-overdue:${task.id}`;
    await dispatchNotification("TASK_OVERDUE", {
      eventId: task.eventId,
      eventName: task.event.name,
      taskTitle: task.title,
      assigneeId: task.assigneeId || undefined,
      dedupeKey,
    });
    result.processed.taskOverdueCount++;
  }

  // 4. VENDOR_PAYMENT_DUE_SOON
  // Not fully paid, not CANCELLED, cost > 0, due within 3 days (72 hours)
  const vendorDueSoonMax = new Date(now.getTime() + 72 * 60 * 60 * 1000);

  const dueSoonVendors = await prisma.vendor.findMany({
    where: {
      status: { not: "CANCELLED" },
      costPaise: { gt: 0 },
      paymentDueDate: {
        gte: now,
        lte: vendorDueSoonMax,
      },
      event: activeEventFilter,
    },
    select: {
      id: true,
      serviceType: true,
      budgetCategory: true,
      costPaise: true,
      paidPaise: true,
      eventId: true,
      event: { select: { name: true } },
    },
    take: PAGE_SIZE,
  });

  for (const v of dueSoonVendors) {
    if (v.paidPaise < v.costPaise) {
      const dedupeKey = `vendor-due:${v.id}:${todayStr}`;
      await dispatchNotification("VENDOR_PAYMENT_DUE_SOON", {
        eventId: v.eventId,
        eventName: v.event.name,
        vendorCategory: v.budgetCategory || v.serviceType,
        dedupeKey,
      });
      result.processed.vendorDueSoonCount++;
    }
  }

  // 5. VENDOR_PAYMENT_OVERDUE
  // Not fully paid, not CANCELLED, cost > 0, paymentDueDate < now, once per vendor
  const overdueVendors = await prisma.vendor.findMany({
    where: {
      status: { not: "CANCELLED" },
      costPaise: { gt: 0 },
      paymentDueDate: { lt: now },
      event: activeEventFilter,
    },
    select: {
      id: true,
      serviceType: true,
      budgetCategory: true,
      costPaise: true,
      paidPaise: true,
      eventId: true,
      event: { select: { name: true } },
    },
    take: PAGE_SIZE,
  });

  for (const v of overdueVendors) {
    if (v.paidPaise < v.costPaise) {
      const dedupeKey = `vendor-overdue:${v.id}`;
      await dispatchNotification("VENDOR_PAYMENT_OVERDUE", {
        eventId: v.eventId,
        eventName: v.event.name,
        vendorCategory: v.budgetCategory || v.serviceType,
        dedupeKey,
      });
      result.processed.vendorOverdueCount++;
    }
  }

  // 6. FORM_RESPONSES_DIGEST
  // Forms with responses in last 24 hours, once per form per day
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const activeForms = await prisma.form.findMany({
    where: {
      event: {
        status: { in: ["PUBLISHED", "DRAFT"] },
      },
      responses: {
        some: {
          submittedAt: { gte: since24h },
        },
      },
    },
    select: {
      id: true,
      title: true,
      eventId: true,
      event: { select: { name: true } },
      _count: {
        select: {
          responses: {
            where: { submittedAt: { gte: since24h } },
          },
        },
      },
    },
    take: PAGE_SIZE,
  });

  for (const form of activeForms) {
    const count = form._count.responses;
    if (count > 0) {
      const dedupeKey = `form-digest:${form.id}:${todayStr}`;
      await dispatchNotification("FORM_RESPONSES_DIGEST", {
        eventId: form.eventId,
        eventName: form.event.name,
        formId: form.id,
        formTitle: form.title,
        count,
        dedupeKey,
      });
      result.processed.formDigestCount++;
    }
  }

  // 7. Retention cleanup
  // Read notifications older than 90 days
  const readRetentionLimit = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const deletedRead = await prisma.notification.deleteMany({
    where: {
      readAt: {
        not: null,
        lt: readRetentionLimit,
      },
    },
  });
  result.cleaned.readNotificationsDeleted = deletedRead.count;

  // All notifications older than 180 days
  const allRetentionLimit = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
  const deletedOld = await prisma.notification.deleteMany({
    where: {
      createdAt: { lt: allRetentionLimit },
    },
  });
  result.cleaned.oldNotificationsDeleted = deletedOld.count;

  // Expired TicketLookupToken rows (expiresAt < now)
  const deletedTokens = await prisma.ticketLookupToken.deleteMany({
    where: {
      expiresAt: { lt: now },
    },
  });
  result.cleaned.expiredTokensDeleted = deletedTokens.count;

  return result;
}
