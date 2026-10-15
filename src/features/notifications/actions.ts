"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { NotificationCategory } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { isValidNotificationLink } from "./catalog";

export interface NotificationItemDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
  eventId: string | null;
  eventName: string | null;
  hasAccess: boolean;
}

/**
 * Returns the unread notification count for the current session user.
 */
export async function getUnreadNotificationCountAction(): Promise<{ count: number }> {
  try {
    const user = await requireUser();
    const count = await prisma.notification.count({
      where: {
        userId: user.id,
        readAt: null,
      },
    });
    return { count };
  } catch {
    // Return 0 silently if not authenticated or error
    return { count: 0 };
  }
}

/**
 * Returns the 10 most recent notifications for the header dropdown.
 */
export async function getRecentNotificationsDropdownAction(): Promise<{
  items: NotificationItemDTO[];
  unreadCount: number;
}> {
  try {
    const user = await requireUser();

    const [items, unreadCount, memberships] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          event: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.notification.count({
        where: { userId: user.id, readAt: null },
      }),
      prisma.eventMember.findMany({
        where: { userId: user.id },
        select: { eventId: true },
      }),
    ]);

    const accessibleEventIds = new Set(memberships.map((m) => m.eventId));

    const dtos: NotificationItemDTO[] = items.map((n) => {
      // If event exists but user is no longer a member, revoke link access
      const hasAccess = !n.eventId || accessibleEventIds.has(n.eventId);
      const link = hasAccess && isValidNotificationLink(n.linkPath) ? n.linkPath : null;

      return {
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        linkPath: link,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
        eventId: n.eventId,
        eventName: n.event ? n.event.name : null,
        hasAccess,
      };
    });

    return { items: dtos, unreadCount };
  } catch {
    return { items: [], unreadCount: 0 };
  }
}

export interface GetNotificationsFilter {
  page?: number;
  filter?: "all" | "unread";
  eventId?: string;
}

export interface GetNotificationsResult {
  items: NotificationItemDTO[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  unreadCount: number;
  eventsList: { id: string; name: string }[];
}

/**
 * Returns paginated notifications with filters for the full /dashboard/notifications page.
 */
export async function getNotificationsListAction(
  filters: GetNotificationsFilter = {}
): Promise<GetNotificationsResult> {
  const user = await requireUser();
  const page = Math.max(1, filters.page || 1);
  const pageSize = 20;
  const skip = (page - 1) * pageSize;

  const whereClause: {
    userId: string;
    readAt?: null;
    eventId?: string;
  } = {
    userId: user.id,
  };

  if (filters.filter === "unread") {
    whereClause.readAt = null;
  }

  if (filters.eventId && filters.eventId !== "all") {
    whereClause.eventId = filters.eventId;
  }

  const [items, totalCount, unreadCount, memberships, userEvents] = await Promise.all([
    prisma.notification.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: {
        event: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.notification.count({ where: whereClause }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.eventMember.findMany({
      where: { userId: user.id },
      select: { eventId: true },
    }),
    prisma.notification.findMany({
      where: { userId: user.id, eventId: { not: null } },
      select: {
        event: { select: { id: true, name: true } },
      },
      distinct: ["eventId"],
    }),
  ]);

  const accessibleEventIds = new Set(memberships.map((m) => m.eventId));

  const eventsList: { id: string; name: string }[] = [];
  for (const n of userEvents) {
    if (n.event) {
      eventsList.push({ id: n.event.id, name: n.event.name });
    }
  }

  const dtos: NotificationItemDTO[] = items.map((n) => {
    const hasAccess = !n.eventId || accessibleEventIds.has(n.eventId);
    const link = hasAccess && isValidNotificationLink(n.linkPath) ? n.linkPath : null;

    return {
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      linkPath: link,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
      eventId: n.eventId,
      eventName: n.event ? n.event.name : null,
      hasAccess,
    };
  });

  return {
    items: dtos,
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    currentPage: page,
    unreadCount,
    eventsList,
  };
}

/**
 * Marks an individual notification as read.
 * Strict ownership check: only the owner can modify their own notification.
 */
export async function markNotificationReadAction(notificationId: string): Promise<{ success: boolean }> {
  const user = await requireUser();

  await prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId: user.id,
    },
    data: {
      readAt: new Date(),
    },
  });

  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/**
 * Marks an individual notification as unread.
 * Strict ownership check.
 */
export async function markNotificationUnreadAction(notificationId: string): Promise<{ success: boolean }> {
  const user = await requireUser();

  await prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId: user.id,
    },
    data: {
      readAt: null,
    },
  });

  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/**
 * Marks all notifications as read for the user (optionally scoped to event).
 */
export async function markAllNotificationsReadAction(eventId?: string): Promise<{ success: boolean }> {
  const user = await requireUser();

  await prisma.notification.updateMany({
    where: {
      userId: user.id,
      readAt: null,
      eventId: eventId && eventId !== "all" ? eventId : undefined,
    },
    data: {
      readAt: new Date(),
    },
  });

  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/**
 * Deletes an individual notification.
 * Strict ownership check: only the owner can delete their notification.
 */
export async function deleteNotificationAction(notificationId: string): Promise<{ success: boolean }> {
  const user = await requireUser();

  await prisma.notification.deleteMany({
    where: {
      id: notificationId,
      userId: user.id,
    },
  });

  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/**
 * Gets notification category preferences for the session user.
 */
export async function getNotificationPreferencesAction(): Promise<{
  preferences: Record<NotificationCategory, boolean>;
}> {
  const user = await requireUser();

  const prefs = await prisma.notificationPreference.findMany({
    where: { userId: user.id },
  });

  // Default is true for all categories
  const preferences: Record<NotificationCategory, boolean> = {
    ACTIVITY: true,
    REMINDERS: true,
    TEAM: true,
  };

  for (const p of prefs) {
    preferences[p.category] = p.inAppEnabled;
  }

  return { preferences };
}

/**
 * Updates a notification preference for a category.
 * Note: TEAM removal notices are mandatory and cannot be disabled in catalog.
 */
export async function updateNotificationPreferenceAction(
  category: NotificationCategory,
  inAppEnabled: boolean
): Promise<{ success: boolean }> {
  const user = await requireUser();

  await prisma.notificationPreference.upsert({
    where: {
      userId_category: {
        userId: user.id,
        category,
      },
    },
    update: { inAppEnabled },
    create: {
      userId: user.id,
      category,
      inAppEnabled,
    },
  });

  revalidatePath("/dashboard/notifications/settings");
  return { success: true };
}
