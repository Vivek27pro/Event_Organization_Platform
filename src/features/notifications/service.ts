import { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  NOTIFICATION_CATALOG,
  resolveRecipientsForType,
  sanitizeNotificationLink,
  TeamMemberInfo,
} from "./catalog";

export interface DispatchNotificationOptions {
  eventId?: string;
  eventName?: string;
  count?: number;
  ticketCount?: number;
  taskTitle?: string;
  vendorCategory?: string;
  role?: string;
  newRole?: string;
  partySize?: number;
  status?: string;
  formTitle?: string;
  formId?: string;
  percentage?: number;
  assigneeId?: string;
  affectedUserId?: string;
  linkPath?: string;
  dedupeKey?: string;
}

/**
 * Dispatches a notification to authorized recipients using the permission matrix.
 * Filters out recipients who have opted out via notification preferences.
 * Wraps all execution in try/catch to NEVER crash or roll back caller transactions.
 */
export async function dispatchNotification(
  type: NotificationType,
  options: DispatchNotificationOptions
): Promise<void> {
  try {
    const meta = NOTIFICATION_CATALOG[type];
    if (!meta) {
      logger.warn(`[notifications] Unknown notification type: ${type}`);
      return;
    }

    let eventName = options.eventName;
    let ownerId: string | undefined;
    let members: TeamMemberInfo[] = [];

    if (options.eventId) {
      // Fetch event name, ownerId, and active members
      const [event, memberRows] = await Promise.all([
        prisma.event.findUnique({
          where: { id: options.eventId },
          select: { name: true, ownerId: true },
        }),
        prisma.eventMember.findMany({
          where: { eventId: options.eventId },
          select: { userId: true, role: true },
        }),
      ]);

      if (event) {
        eventName = eventName || event.name;
        ownerId = event.ownerId;
      }
      members = memberRows;
    }

    const context: Record<string, unknown> = {
      ...options,
      eventName: eventName || "Event",
    };

    // Resolve candidates using permission matrix
    const candidateUserIds = resolveRecipientsForType(type, {
      members,
      ownerId,
      assigneeId: options.assigneeId,
      affectedUserId: options.affectedUserId,
    });

    if (candidateUserIds.length === 0) {
      return;
    }

    // Filter by preferences unless mandatory (e.g. REMOVED_FROM_EVENT)
    let eligibleUserIds = candidateUserIds;
    if (!meta.isMandatory) {
      const preferences = await prisma.notificationPreference.findMany({
        where: {
          userId: { in: candidateUserIds },
          category: meta.category,
        },
        select: { userId: true, inAppEnabled: true },
      });

      const disabledUserMap = new Map(
        preferences.map((p) => [p.userId, p.inAppEnabled])
      );

      eligibleUserIds = candidateUserIds.filter(
        (userId) => disabledUserMap.get(userId) !== false
      );
    }

    if (eligibleUserIds.length === 0) {
      return;
    }

    const title = meta.formatTitle(context);
    const rawLink =
      options.linkPath || (meta.defaultLinkPath ? meta.defaultLinkPath(context) : null);
    const sanitizedLink = sanitizeNotificationLink(rawLink);

    // Batching rule for NEW_GUEST_REGISTERED and TICKET_ORDER_COMPLETED
    const isBatchedType =
      type === "NEW_GUEST_REGISTERED" || type === "TICKET_ORDER_COMPLETED";

    for (const userId of eligibleUserIds) {
      try {
        if (isBatchedType && options.eventId) {
          // Look for an existing UNREAD notification for this user, event, and type
          const existing = await prisma.notification.findFirst({
            where: {
              userId,
              eventId: options.eventId,
              type,
              readAt: null,
            },
            orderBy: { createdAt: "desc" },
          });

          if (existing) {
            // Parse existing count from body or increment
            const match = existing.body.match(/^(\d+)\s+new/);
            const currentCount = match ? parseInt(match[1], 10) : 1;
            const newCount = currentCount + (options.count || options.ticketCount || 1);

            const updatedBody = meta.formatBody({
              ...context,
              count: newCount,
              ticketCount: newCount,
            });

            await prisma.notification.update({
              where: { id: existing.id },
              data: {
                body: updatedBody,
                createdAt: new Date(), // bump timestamp
              },
            });
            continue;
          }
        }

        const body = meta.formatBody(context);

        // Dedupe key handling
        if (options.dedupeKey) {
          // Check if dedupeKey already exists for this user
          const existingWithKey = await prisma.notification.findUnique({
            where: {
              userId_dedupeKey: {
                userId,
                dedupeKey: options.dedupeKey,
              },
            },
          });

          if (existingWithKey) {
            continue; // Already processed idempotently
          }
        }

        await prisma.notification.create({
          data: {
            userId,
            eventId: options.eventId || null,
            type,
            title,
            body,
            linkPath: sanitizedLink,
            dedupeKey: options.dedupeKey || null,
          },
        });
      } catch (userErr) {
        // Individual recipient failure must not break others
        logger.warn(`[notifications] Failed creating notification for user ${userId}`, {
          error: userErr instanceof Error ? userErr.message : String(userErr),
        });
      }
    }
  } catch (err) {
    // Top-level failure must never throw
    logger.warn("[notifications] dispatchNotification non-fatal error", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Removes all notifications of a user for an event when the user is removed from that event,
 * and creates the single REMOVED_FROM_EVENT notice (linking to /dashboard).
 */
export async function handleMemberRemovedNotifications(
  eventId: string,
  userId: string,
  eventName: string
): Promise<void> {
  try {
    // 1. Delete all prior notifications for this user on this event
    await prisma.notification.deleteMany({
      where: {
        userId,
        eventId,
      },
    });

    // 2. Dispatch the single REMOVED_FROM_EVENT notice (link points to /dashboard)
    await dispatchNotification("REMOVED_FROM_EVENT", {
      eventId,
      eventName,
      affectedUserId: userId,
      linkPath: "/dashboard",
    });
  } catch (err) {
    logger.warn("[notifications] handleMemberRemovedNotifications non-fatal error", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
