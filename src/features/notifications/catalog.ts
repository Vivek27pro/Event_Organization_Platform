import { NotificationType, NotificationCategory, EventRole } from "@prisma/client";
import { can } from "@/lib/permissions";

export interface NotificationTypeMeta {
  type: NotificationType;
  category: NotificationCategory;
  isMandatory?: boolean; // Cannot be disabled by preferences (e.g. REMOVED_FROM_EVENT)
  formatTitle: (context: Record<string, unknown>) => string;
  formatBody: (context: Record<string, unknown>) => string;
  defaultLinkPath?: (context: Record<string, unknown>) => string;
}

/**
 * Validates that a linkPath is a strictly relative internal application path.
 * Rejects absolute URLs (http://, https://), protocol-relative (//),
 * javascript:, data:, and paths with backslashes.
 */
export function isValidNotificationLink(link: string | null | undefined): boolean {
  if (!link) return false;
  const trimmed = link.trim();
  // Must start with exactly one forward slash, not two
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return false;
  }
  // No backslashes
  if (trimmed.includes("\\")) {
    return false;
  }
  // No schemes or protocol injections
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("javascript:") ||
    lower.includes("data:") ||
    lower.includes("vbscript:") ||
    lower.includes("http:") ||
    lower.includes("https:")
  ) {
    return false;
  }
  return true;
}

/**
 * Sanitizes linkPath before storage or rendering.
 * Returns null if the link does not pass validation.
 */
export function sanitizeNotificationLink(link: string | null | undefined): string | null {
  if (!isValidNotificationLink(link)) {
    return null;
  }
  return link!.trim();
}

/**
 * Truncates text safely with an ellipsis if length exceeds max.
 */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + "…";
}

export const NOTIFICATION_CATALOG: Record<NotificationType, NotificationTypeMeta> = {
  // --- ACTIVITY ---
  NEW_GUEST_REGISTERED: {
    type: "NEW_GUEST_REGISTERED",
    category: "ACTIVITY",
    formatTitle: (ctx) => truncate(`New registration: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) => {
      const count = Number(ctx.count) || 1;
      return truncate(
        count === 1
          ? `1 new guest registration has been received for ${ctx.eventName || "your event"}.`
          : `${count} new guest registrations have been received for ${ctx.eventName || "your event"}.`,
        300
      );
    },
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/guests`,
  },
  GUEST_RSVP_CHANGED: {
    type: "GUEST_RSVP_CHANGED",
    category: "ACTIVITY",
    formatTitle: (ctx) => truncate(`RSVP update: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) => {
      const status = ctx.status ? String(ctx.status).toLowerCase() : "updated";
      const partySize = Number(ctx.partySize) || 1;
      return truncate(
        `A guest responded '${status}' with party size ${partySize} for ${ctx.eventName || "your event"}.`,
        300
      );
    },
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/guests`,
  },
  TICKET_ORDER_COMPLETED: {
    type: "TICKET_ORDER_COMPLETED",
    category: "ACTIVITY",
    formatTitle: (ctx) => truncate(`Ticket order: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) => {
      const ticketCount = Number(ctx.ticketCount) || 1;
      return truncate(
        ticketCount === 1
          ? `1 ticket was registered for ${ctx.eventName || "your event"}.`
          : `${ticketCount} tickets were registered for ${ctx.eventName || "your event"}.`,
        300
      );
    },
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/tickets`,
  },
  FORM_RESPONSES_DIGEST: {
    type: "FORM_RESPONSES_DIGEST",
    category: "ACTIVITY",
    formatTitle: (ctx) => truncate(`Form responses: ${ctx.formTitle || "Custom Form"}`, 120),
    formatBody: (ctx) => {
      const count = Number(ctx.count) || 1;
      return truncate(
        count === 1
          ? `1 new response was submitted in the last 24 hours for ${ctx.formTitle || "your form"}.`
          : `${count} new responses were submitted in the last 24 hours for ${ctx.formTitle || "your form"}.`,
        300
      );
    },
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/forms/${ctx.formId}/responses`,
  },
  CAPACITY_NEARLY_FULL: {
    type: "CAPACITY_NEARLY_FULL",
    category: "ACTIVITY",
    formatTitle: (ctx) => truncate(`Capacity warning: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) => {
      const percent = ctx.percentage ? `${ctx.percentage}%` : "90%";
      return truncate(
        `${ctx.eventName || "Your event"} has reached ${percent} capacity.`,
        300
      );
    },
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}`,
  },

  // --- REMINDERS ---
  EVENT_STARTS_TOMORROW: {
    type: "EVENT_STARTS_TOMORROW",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Starting tomorrow: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `${ctx.eventName || "Your event"} is starting within 24 hours. Check schedules and team readiness.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}`,
  },
  TASK_ASSIGNED_TO_YOU: {
    type: "TASK_ASSIGNED_TO_YOU",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Task assigned: ${ctx.taskTitle || "Task"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `You were assigned the task '${ctx.taskTitle || "Task"}' in ${ctx.eventName || "an event"}.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/tasks`,
  },
  TASK_DUE_SOON: {
    type: "TASK_DUE_SOON",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Task due soon: ${ctx.taskTitle || "Task"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `Task '${ctx.taskTitle || "Task"}' is due within 24 hours in ${ctx.eventName || "your event"}.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/tasks`,
  },
  TASK_OVERDUE: {
    type: "TASK_OVERDUE",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Task overdue: ${ctx.taskTitle || "Task"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `Task '${ctx.taskTitle || "Task"}' in ${ctx.eventName || "your event"} is past its deadline.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/tasks`,
  },
  VENDOR_PAYMENT_DUE_SOON: {
    type: "VENDOR_PAYMENT_DUE_SOON",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Vendor payment due soon: ${ctx.vendorCategory || "Vendor"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `A vendor payment in category '${ctx.vendorCategory || "Vendor"}' is due within 3 days for ${ctx.eventName || "your event"}.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/vendors`,
  },
  VENDOR_PAYMENT_OVERDUE: {
    type: "VENDOR_PAYMENT_OVERDUE",
    category: "REMINDERS",
    formatTitle: (ctx) => truncate(`Vendor payment overdue: ${ctx.vendorCategory || "Vendor"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `A vendor payment in category '${ctx.vendorCategory || "Vendor"}' for ${ctx.eventName || "your event"} is overdue.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/vendors`,
  },

  // --- TEAM ---
  INVITE_ACCEPTED: {
    type: "INVITE_ACCEPTED",
    category: "TEAM",
    formatTitle: (ctx) => truncate(`Team member joined: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `A new team member accepted their invitation as ${ctx.role || "staff"} for ${ctx.eventName || "your event"}.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}/settings`,
  },
  MEMBER_ROLE_CHANGED: {
    type: "MEMBER_ROLE_CHANGED",
    category: "TEAM",
    formatTitle: (ctx) => truncate(`Role updated: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `Your role in ${ctx.eventName || "the event"} was updated to ${ctx.newRole || "member"}.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}`,
  },
  REMOVED_FROM_EVENT: {
    type: "REMOVED_FROM_EVENT",
    category: "TEAM",
    isMandatory: true, // Cannot be disabled by user preferences
    formatTitle: (ctx) => truncate(`Removed from event: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `You were removed from the team for ${ctx.eventName || "the event"}.`,
        300
      ),
    defaultLinkPath: () => `/dashboard`,
  },
  EVENT_SUSPENDED: {
    type: "EVENT_SUSPENDED",
    category: "TEAM",
    isMandatory: true,
    formatTitle: (ctx) => truncate(`Event suspended: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `Your event '${ctx.eventName || "Event"}' has been suspended by platform administrators. Public access and ticket sales are paused.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}`,
  },
  EVENT_UNSUSPENDED: {
    type: "EVENT_UNSUSPENDED",
    category: "TEAM",
    isMandatory: true,
    formatTitle: (ctx) => truncate(`Event unsuspended: ${ctx.eventName || "Event"}`, 120),
    formatBody: (ctx) =>
      truncate(
        `The suspension on '${ctx.eventName || "Event"}' has been lifted by platform administrators.`,
        300
      ),
    defaultLinkPath: (ctx) => `/dashboard/events/${ctx.eventId}`,
  },
};

export interface TeamMemberInfo {
  userId: string;
  role: EventRole;
}

export interface RecipientResolveContext {
  members: TeamMemberInfo[];
  ownerId?: string;
  assigneeId?: string;
  affectedUserId?: string;
}

/**
 * Pure recipient resolver using can() and the permission matrix.
 * Decides which user IDs are authorized to receive each notification type.
 */
export function resolveRecipientsForType(
  type: NotificationType,
  ctx: RecipientResolveContext
): string[] {
  const recipients = new Set<string>();

  switch (type) {
    case "NEW_GUEST_REGISTERED":
    case "GUEST_RSVP_CHANGED": {
      for (const m of ctx.members) {
        if (can(m.role, "guests:view")) {
          recipients.add(m.userId);
        }
      }
      break;
    }

    case "TICKET_ORDER_COMPLETED":
    case "CAPACITY_NEARLY_FULL": {
      for (const m of ctx.members) {
        if (can(m.role, "tickets:view")) {
          recipients.add(m.userId);
        }
      }
      break;
    }

    case "FORM_RESPONSES_DIGEST": {
      for (const m of ctx.members) {
        if (can(m.role, "forms:view")) {
          recipients.add(m.userId);
        }
      }
      break;
    }

    case "VENDOR_PAYMENT_DUE_SOON":
    case "VENDOR_PAYMENT_OVERDUE": {
      for (const m of ctx.members) {
        if (can(m.role, "vendors:view")) {
          recipients.add(m.userId);
        }
      }
      break;
    }

    case "TASK_ASSIGNED_TO_YOU":
    case "TASK_DUE_SOON": {
      if (ctx.assigneeId) {
        recipients.add(ctx.assigneeId);
      }
      break;
    }

    case "TASK_OVERDUE": {
      if (ctx.assigneeId) {
        recipients.add(ctx.assigneeId);
      }
      // Overdue is also visible to OWNER and MANAGER
      for (const m of ctx.members) {
        if (m.role === "OWNER" || m.role === "MANAGER") {
          recipients.add(m.userId);
        }
      }
      break;
    }

    case "EVENT_STARTS_TOMORROW": {
      // All active members of the event
      for (const m of ctx.members) {
        recipients.add(m.userId);
      }
      break;
    }

    case "INVITE_ACCEPTED": {
      // The affected user, plus the OWNER
      if (ctx.affectedUserId) {
        recipients.add(ctx.affectedUserId);
      }
      if (ctx.ownerId) {
        recipients.add(ctx.ownerId);
      } else {
        const owner = ctx.members.find((m) => m.role === "OWNER");
        if (owner) recipients.add(owner.userId);
      }
      break;
    }

    case "MEMBER_ROLE_CHANGED": {
      if (ctx.affectedUserId) {
        recipients.add(ctx.affectedUserId);
      }
      break;
    }

    case "REMOVED_FROM_EVENT": {
      if (ctx.affectedUserId) {
        recipients.add(ctx.affectedUserId);
      }
      break;
    }

    case "EVENT_SUSPENDED":
    case "EVENT_UNSUSPENDED": {
      if (ctx.ownerId) {
        recipients.add(ctx.ownerId);
      } else {
        const owner = ctx.members.find((m) => m.role === "OWNER");
        if (owner) recipients.add(owner.userId);
      }
      break;
    }
  }

  // Cap fan-out at 50 recipients
  return Array.from(recipients).slice(0, 50);
}
