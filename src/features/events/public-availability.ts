/**
 * Shared helper for event public availability and suspension verification.
 * Used across public event pages, registration/RSVP endpoints, form submissions, and check-in.
 */

export interface EventAvailabilityCheck {
  status: string;
  suspendedAt?: Date | null;
  visibility?: string;
}

/**
 * Checks whether an event is suspended by platform administrators.
 */
export function isEventSuspended(event: { suspendedAt?: Date | null } | null | undefined): boolean {
  return Boolean(event && event.suspendedAt !== null && event.suspendedAt !== undefined);
}

/**
 * Determines whether an event is publicly accessible on the web (/e/[publicSlug]).
 * Must be PUBLISHED, not suspended, and have PUBLIC or PRIVATE (unlisted) visibility.
 * INVITE_ONLY events are inaccessible via public slug.
 */
export function isEventPubliclyAccessible<T extends EventAvailabilityCheck>(
  event: T | null | undefined
): event is T {
  if (!event) return false;
  if (isEventSuspended(event)) return false;
  if (event.status !== "PUBLISHED") return false;
  if (event.visibility === "INVITE_ONLY") return false;
  return true;
}

/**
 * Determines whether public interactions (RSVP links, invite joins, public forms, check-in)
 * can proceed. Suspended or un-published events are blocked.
 */
export function isEventInteractionAllowed<T extends { status: string; suspendedAt?: Date | null }>(
  event: T | null | undefined
): event is T {
  if (!event) return false;
  if (isEventSuspended(event)) return false;
  if (event.status !== "PUBLISHED") return false;
  return true;
}
