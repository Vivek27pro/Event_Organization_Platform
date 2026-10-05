import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { GlobalRole } from "@prisma/client";

export type Action =
  | "admin:access"
  | "admin:manage_users"
  | "event:create"
  | "event:read"
  | "event:update"
  | "event:delete"
  | "task:manage"
  | "guest:manage"
  | "vendor:manage"
  | "form:manage"
  | (string & {});

export interface UserPermissionContext {
  id?: string;
  globalRole?: GlobalRole | "USER" | "ADMIN" | null;
  [key: string]: unknown;
}

/**
 * Evaluates whether a user can perform an action on a given resource.
 *
 * Current scope (Phase 1):
 * - Evaluates global roles: ADMIN has broad administrative permissions.
 * - Defaults to false for unknown actions or standard users.
 *
 * TODO (Phase 2+): Per-event roles and scopes:
 * - Check event-level roles (ORGANIZER, CO_ORGANIZER, STAFF, ATTENDEE)
 * - Check resource ownership (e.g. event.organizerId === user.id)
 * - Check vendor or guest specific access tokens
 */
export function can(
  user: UserPermissionContext | null | undefined,
  action: Action,
  _resource?: unknown
): boolean {
  void _resource;
  if (!user) {
    return false;
  }

  // Global ADMIN role can perform administrative actions
  if (user.globalRole === "ADMIN") {
    return true;
  }

  // Global USER permissions in Phase 1
  if (user.globalRole === "USER") {
    // Basic user-level permissions placeholder
    if (action === "profile:edit") {
      return true;
    }
  }

  // TODO: Phase 2 - Add event-level role checks when Event & EventMember models are added.
  // Example: if (resource?.event?.members.some(m => m.userId === user.id && m.role === 'ORGANIZER')) return true;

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
