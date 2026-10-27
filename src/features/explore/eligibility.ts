import { isEventPubliclyAccessible, type EventAvailabilityCheck } from "@/features/events/public-availability";

export interface ExploreEligibilityEvent extends EventAvailabilityCheck {
  status: string;
  visibility?: string;
  suspendedAt?: Date | null;
  listedInExplore?: boolean | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

/**
 * Pure function determining whether an event is eligible for the public Explore page and sitemap.
 * Must meet ALL of:
 * 1. isEventPubliclyAccessible (PUBLISHED, not suspended, visibility not INVITE_ONLY)
 * 2. visibility === "PUBLIC"
 * 3. status === "PUBLISHED"
 * 4. status !== "CANCELLED"
 * 5. !suspendedAt
 * 6. listedInExplore === true
 * 7. Not yet ended: (endsAt ?? startsAt) >= now
 */
export function isEventExploreEligible<T extends ExploreEligibilityEvent>(
  event: T | null | undefined,
  now: Date = new Date()
): event is T {
  if (!event) return false;
  if (!isEventPubliclyAccessible(event)) return false;
  if (event.visibility !== "PUBLIC") return false;
  if (event.status === "CANCELLED" || event.status !== "PUBLISHED") return false;
  if (Boolean(event.suspendedAt)) return false;
  if (!event.listedInExplore) return false;

  const cutoff = event.endsAt ?? event.startsAt;
  if (!cutoff) return false;
  if (new Date(cutoff).getTime() < now.getTime()) return false;

  return true;
}

/**
 * Validates explore page parameter (integer, 1 to 200; anything else becomes 1)
 */
export function validateExplorePagination(pageParam: unknown): number {
  if (typeof pageParam === "number") {
    if (isNaN(pageParam) || pageParam < 1) return 1;
    if (pageParam > 200) return 200;
    return Math.floor(pageParam);
  }
  if (typeof pageParam === "string") {
    const parsed = parseInt(pageParam.trim(), 10);
    if (isNaN(parsed) || parsed < 1) return 1;
    if (parsed > 200) return 200;
    return parsed;
  }
  return 1;
}

/**
 * Sanitizes search input (trim, max 60 characters)
 */
export function sanitizeExploreSearch(queryParam: unknown): string {
  if (typeof queryParam !== "string") return "";
  const trimmed = queryParam.trim();
  if (trimmed.length > 60) {
    return trimmed.slice(0, 60);
  }
  return trimmed;
}

