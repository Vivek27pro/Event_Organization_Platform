import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { GlobalRole, EventRole, EventStatus } from "@prisma/client";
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
  | "task:manage"
  | "guest:manage"
  | "vendor:manage"
  | "form:manage"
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
  [key: string]: unknown;
}

/**
 * Evaluates whether a user can perform an action on a given resource.
 *
 * Phase 2 Permissions Logic:
 * - ADMIN: Granted all permissions.
 * - Authenticated users: Can create events, edit their profile.
 * - Event Actions (read, update, publish, cancel, delete):
 *   Only event OWNER (via ownerId or EventMember with role OWNER) can perform these actions.
 *   - Only DRAFT events can be deleted. Published events cannot be deleted (they must be cancelled instead).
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

  // Event-specific actions
  const eventResource = resource as EventResourceContext | undefined;
  if (eventResource) {
    const isOwner =
      eventResource.ownerId === user.id ||
      eventResource.members?.some(
        (m) => m.userId === user.id && m.role === "OWNER"
      );

    if (!isOwner) {
      return false;
    }

    if (action === "event:read" || action === "event:update" || action === "event:publish") {
      return true;
    }

    if (action === "event:cancel") {
      // Published events can be cancelled
      return eventResource.status === "PUBLISHED";
    }

    if (action === "event:delete") {
      // Soft rule: Only DRAFT events can be deleted. Published events cannot be deleted.
      return !eventResource.status || eventResource.status === "DRAFT";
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
 * Helper to fetch an event and verify that the user is its OWNER.
 * Returns the event if authorized, or throws an error.
 */
export async function requireEventOwner(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      category: true,
      members: true,
    },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  const isOwner =
    event.ownerId === userId ||
    event.members.some((m) => m.userId === userId && m.role === "OWNER");

  if (!isOwner) {
    throw new Error("Unauthorized: You do not own this event.");
  }

  return event;
}
