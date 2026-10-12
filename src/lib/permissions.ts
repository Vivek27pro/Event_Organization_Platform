import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { GlobalRole, EventRole, EventStatus, DocumentCategory } from "@prisma/client";
import { prisma } from "@/lib/db";

export type Action =
  | "admin:access"
  | "admin:manage_users"
  | "profile:edit"
  | "event:create"
  | "event:read"
  | "event:update"
  | "event:delete"
  | "event:publish"
  | "event:cancel"
  | "event:customize"
  | "task:create"
  | "task:read"
  | "task:update"
  | "task:status_change"
  | "task:delete"
  | "schedule:create"
  | "schedule:read"
  | "schedule:update"
  | "schedule:delete"
  | "guest:create"
  | "guest:read"
  | "guest:update"
  | "guest:delete"
  | "guest:import"
  | "guest:invite"
  | "vendor:create"
  | "vendor:read"
  | "vendor:update"
  | "vendor:delete"
  | "budget:read"
  | "budget:update"
  | "expense:create"
  | "expense:update"
  | "expense:delete"
  | "form:create"
  | "form:read"
  | "form:update"
  | "form:delete"
  | "form:publish"
  | "form:close"
  | "form:response_read"
  | "form:response_delete"
  | "document:create"
  | "document:read"
  | "document:download"
  | "document:update"
  | "document:delete"
  | "ticket:create"
  | "ticket:read"
  | "ticket:update"
  | "ticket:delete"
  | "order:read"
  | (string & {});

export interface UserPermissionContext {
  id?: string;
  globalRole?: GlobalRole | "USER" | "ADMIN" | string | null;
}

export interface EventResourceContext {
  id?: string;
  ownerId?: string;
  status?: EventStatus | string;
  members?: Array<{ userId: string; role: EventRole | string }>;
  assigneeId?: string | null;
  event?: EventResourceContext;
  [key: string]: unknown;
}

/**
 * Resolves the user's role on an event based on ownerId and membership list.
 */
export function getUserEventRole(
  userId: string,
  resource?: EventResourceContext | null
): EventRole | null {
  if (!resource) return null;

  const ownerId = resource.ownerId || resource.event?.ownerId;
  if (ownerId && ownerId === userId) {
    return "OWNER";
  }

  const members = resource.members || resource.event?.members;
  if (members && Array.isArray(members)) {
    const member = members.find((m) => m.userId === userId);
    if (member) {
      return member.role as EventRole;
    }
  }

  return null;
}

/**
 * Evaluates whether a user can perform an action on a given resource.
 *
 * Phase 3A Permissions Logic:
 * - ADMIN: Granted all permissions.
 * - Authenticated users: Can create events, edit their profile.
 * - Event Actions:
 *   - Read: Any event member (OWNER, MANAGER, FINANCE, GUEST_MANAGER, VOLUNTEER).
 *   - Update, Publish, Cancel, Delete: Only event OWNER.
 * - Task Actions:
 *   - Full task access (create, update, delete, status_change): OWNER and MANAGER.
 *   - VOLUNTEER: Can view tasks and change the status of tasks assigned to them only.
 *   - FINANCE and GUEST_MANAGER: Can view tasks only.
 *   - Non-members: No access.
 */
export function can(
  user: UserPermissionContext | null | undefined,
  action: Action,
  resource?: EventResourceContext | unknown
): boolean {
  if (!user || !user.id) {
    return false;
  }

  // Global ADMIN role can perform all administrative actions
  if (user.globalRole === "ADMIN") {
    return true;
  }

  // Profile actions
  if (action === "profile:edit") {
    return true;
  }

  // Any authenticated user can initiate creating an event
  if (action === "event:create") {
    return true;
  }

  // Event & Task resource checks
  const eventResource = resource as EventResourceContext | undefined;
  if (eventResource) {
    const eventRole = getUserEventRole(user.id, eventResource);

    // Non-members have no access to event resources
    if (!eventRole) {
      return false;
    }

    // Event reading: Any member
    if (action === "event:read") {
      return true;
    }

    // Event updates and publishing: OWNER only
    if (action === "event:update" || action === "event:publish") {
      return eventRole === "OWNER";
    }

    if (action === "event:cancel") {
      const status = eventResource.status || eventResource.event?.status;
      return eventRole === "OWNER" && status === "PUBLISHED";
    }

    if (action === "event:delete") {
      const status = eventResource.status || eventResource.event?.status;
      return eventRole === "OWNER" && (!status || status === "DRAFT");
    }

    // Event customization: OWNER and MANAGER
    if (action === "event:customize") {
      return eventRole === "OWNER" || eventRole === "MANAGER";
    }

    // Task reading: All members
    if (action === "task:read") {
      return true;
    }

    // Task creation, editing details, deleting: OWNER and MANAGER only
    if (action === "task:create" || action === "task:update" || action === "task:delete") {
      return eventRole === "OWNER" || eventRole === "MANAGER";
    }

    // Schedule reading: All members
    if (action === "schedule:read") {
      return true;
    }

    // Schedule management: OWNER and MANAGER only
    if (
      action === "schedule:create" ||
      action === "schedule:update" ||
      action === "schedule:delete"
    ) {
      return eventRole === "OWNER" || eventRole === "MANAGER";
    }

    // Guest management: OWNER, MANAGER, and GUEST_MANAGER only
    if (
      action === "guest:create" ||
      action === "guest:read" ||
      action === "guest:update" ||
      action === "guest:delete" ||
      action === "guest:import" ||
      action === "guest:invite"
    ) {
      return (
        eventRole === "OWNER" ||
        eventRole === "MANAGER" ||
        eventRole === "GUEST_MANAGER"
      );
    }

    // Vendor and Budget management: OWNER, MANAGER, and FINANCE only
    if (
      action === "vendor:create" ||
      action === "vendor:read" ||
      action === "vendor:update" ||
      action === "vendor:delete" ||
      action === "budget:read" ||
      action === "budget:update" ||
      action === "expense:create" ||
      action === "expense:update" ||
      action === "expense:delete"
    ) {
      return (
        eventRole === "OWNER" ||
        eventRole === "MANAGER" ||
        eventRole === "FINANCE"
      );
    }

    // Form and Response management:
    // OWNER and MANAGER: build, publish, close, delete forms, read and delete responses
    // GUEST_MANAGER: read forms and responses only
    // Other members (FINANCE, VOLUNTEER) and non-members: no access
    if (action === "form:read" || action === "form:response_read") {
      return (
        eventRole === "OWNER" ||
        eventRole === "MANAGER" ||
        eventRole === "GUEST_MANAGER"
      );
    }

    if (
      action === "form:create" ||
      action === "form:update" ||
      action === "form:delete" ||
      action === "form:publish" ||
      action === "form:close" ||
      action === "form:response_delete"
    ) {
      return eventRole === "OWNER" || eventRole === "MANAGER";
    }

    // Document management:
    // OWNER and MANAGER: upload, edit, download, delete everything.
    // FINANCE: view and download documents in categories CONTRACT, INVOICE, AGREEMENT only; may upload in those categories; may not delete.
    // All other members and non-members: no access.
    if (
      action === "document:create" ||
      action === "document:read" ||
      action === "document:download" ||
      action === "document:update" ||
      action === "document:delete"
    ) {
      if (eventRole === "OWNER" || eventRole === "MANAGER") {
        return true;
      }
      if (eventRole === "FINANCE") {
        if (action === "document:update" || action === "document:delete") {
          return false;
        }
        const category =
          (eventResource as { category?: DocumentCategory })?.category ||
          (eventResource as { document?: { category?: DocumentCategory } })?.document?.category;
        const financeCategories: (DocumentCategory | string)[] = ["CONTRACT", "INVOICE", "AGREEMENT"];
        if (action === "document:create") {
          return !category || financeCategories.includes(category);
        }
        if (action === "document:download") {
          return !!category && financeCategories.includes(category);
        }
        if (action === "document:read") {
          return !category || financeCategories.includes(category);
        }
      }
      return false;
    }

    // Ticket & Order permissions
    if (action === "ticket:read" || action === "order:read") {
      return (
        eventRole === "OWNER" ||
        eventRole === "MANAGER" ||
        eventRole === "FINANCE" ||
        eventRole === "GUEST_MANAGER"
      );
    }

    if (action === "ticket:create" || action === "ticket:update" || action === "ticket:delete") {
      return eventRole === "OWNER" || eventRole === "MANAGER";
    }

    // Quick task status change:
    // OWNER and MANAGER: any task
    // VOLUNTEER: only tasks assigned to them
    if (action === "task:status_change") {
      if (eventRole === "OWNER" || eventRole === "MANAGER") {
        return true;
      }
      if (eventRole === "VOLUNTEER") {
        const assigneeId =
          eventResource.assigneeId ||
          (eventResource as { task?: { assigneeId?: string | null } }).task?.assigneeId;
        return assigneeId === user.id;
      }
      return false;
    }
  }

  // Default deny
  return false;
}

/**
 * Server-side helper that enforces an authenticated user session.
 * If the user is unauthenticated, redirects them to /login.
 * Returns the authenticated user object.
 */
export async function requireUser() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return session.user;
}

/**
 * Helper to fetch an event and verify that the user is an event member.
 * Returns the event, role, and member record if authorized, or throws an error.
 */
export async function requireEventMember(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      category: true,
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  const role = getUserEventRole(userId, event);
  if (!role) {
    throw new Error("Unauthorized: You do not have access to this event.");
  }

  const member = event.members.find((m) => m.userId === userId);

  return { event, role, member };
}

/**
 * Helper to fetch an event and verify that the user is its OWNER.
 * Returns the event if authorized, or throws an error.
 */
export async function requireEventOwner(eventId: string, userId: string) {
  const { event, role } = await requireEventMember(eventId, userId);

  if (role !== "OWNER") {
    throw new Error("Unauthorized: You do not own this event.");
  }

  return event;
}
