export type AnalyticsDateRange = "7d" | "30d" | "all";

export interface DailyBucket {
  dateStr: string; // YYYY-MM-DD (UTC)
  label: string;   // e.g. "Oct 12"
  count: number;
}

/**
 * Pure helper: Computes start and end UTC date boundaries for a selected range.
 */
export function getDateRangeBounds(
  range: AnalyticsDateRange,
  eventCreatedAt: Date = new Date(),
  now: Date = new Date()
): { start: Date; end: Date } {
  const end = new Date(now);

  if (range === "7d") {
    // 7 days including today (now - 6 days at start of UTC day)
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6, 0, 0, 0, 0));
    return { start, end };
  }

  if (range === "30d") {
    // 30 days including today (now - 29 days at start of UTC day)
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29, 0, 0, 0, 0));
    return { start, end };
  }

  // "all" - start from the event's creation date (floored to start of UTC day)
  const start = new Date(
    Date.UTC(
      eventCreatedAt.getUTCFullYear(),
      eventCreatedAt.getUTCMonth(),
      eventCreatedAt.getUTCDate(),
      0,
      0,
      0,
      0
    )
  );

  return { start, end };
}

/**
 * Pure helper: Generates consecutive daily buckets with 0 count between start and end (UTC).
 * Ensures zero-fill so charts have no gaps.
 */
export function generateDailyBuckets(start: Date, end: Date): DailyBucket[] {
  const buckets: DailyBucket[] = [];
  const current = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const endLimit = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  while (current.getTime() <= endLimit.getTime()) {
    const yyyy = current.getUTCFullYear();
    const mm = String(current.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(current.getUTCDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const label = `${monthNames[current.getUTCMonth()]} ${current.getUTCDate()}`;

    buckets.push({
      dateStr,
      label,
      count: 0,
    });

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return buckets;
}

/**
 * Pure helper: Fills an array of zero-filled daily buckets with given timestamps in UTC.
 */
export function bucketTimestamps(
  timestamps: (Date | string)[],
  buckets: DailyBucket[]
): DailyBucket[] {
  const bucketMap = new Map<string, DailyBucket>();
  for (const b of buckets) {
    bucketMap.set(b.dateStr, { ...b });
  }

  for (const ts of timestamps) {
    if (!ts) continue;
    const d = typeof ts === "string" ? new Date(ts) : ts;
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const key = `${yyyy}-${mm}-${dd}`;

    const existing = bucketMap.get(key);
    if (existing) {
      existing.count += 1;
    }
  }

  return Array.from(bucketMap.values());
}

/**
 * Pure helper: Calculates door check-in rate as a percentage rounded to 1 decimal place.
 */
export function calculateCheckInRate(checkedInCount: number, validCount: number): number {
  if (validCount <= 0) return 0;
  return Math.round((checkedInCount / validCount) * 1000) / 10;
}

/**
 * Pure helper: Computes no-show estimate when event has ended.
 * Returns null if event is ongoing or in the future.
 */
export function calculateNoShowEstimate(
  isEventEnded: boolean,
  validTicketsCount: number,
  checkedInCount: number
): number | null {
  if (!isEventEnded) return null;
  return Math.max(0, validTicketsCount - checkedInCount);
}
