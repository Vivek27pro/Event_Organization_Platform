interface RateLimitWindow {
  timestamps: number[];
}

const userHourlyLimits = new Map<string, RateLimitWindow>();
const userDailyLimits = new Map<string, RateLimitWindow>();
const eventDailyLimits = new Map<string, RateLimitWindow>();

function checkWindow(
  map: Map<string, RateLimitWindow>,
  key: string,
  limit: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;

  let record = map.get(key);
  if (!record) {
    record = { timestamps: [] };
    map.set(key, record);
  }

  // Filter out expired timestamps
  record.timestamps = record.timestamps.filter((ts) => ts > cutoff);

  if (record.timestamps.length >= limit) {
    return false;
  }

  record.timestamps.push(now);
  return true;
}

/**
 * Checks per-user AI rate limits:
 * - 10 requests per hour
 * - 30 requests per day
 */
export function checkAIUserRateLimit(userId: string): { success: boolean; error?: string } {
  const HOUR_MS = 60 * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  if (!checkWindow(userHourlyLimits, userId, 10, HOUR_MS)) {
    return {
      success: false,
      error: "Hourly AI request limit reached (maximum 10 requests per hour). Please try again later.",
    };
  }

  if (!checkWindow(userDailyLimits, userId, 30, DAY_MS)) {
    return {
      success: false,
      error: "Daily AI request limit reached (maximum 30 requests per day). Please try again tomorrow.",
    };
  }

  return { success: true };
}

/**
 * Checks per-event AI rate limits:
 * - 20 requests per day
 */
export function checkAIEventRateLimit(eventId: string): { success: boolean; error?: string } {
  const DAY_MS = 24 * 60 * 60 * 1000;

  if (!checkWindow(eventDailyLimits, eventId, 20, DAY_MS)) {
    return {
      success: false,
      error: "Daily event AI limit reached (maximum 20 requests per day for this event).",
    };
  }

  return { success: true };
}

/**
 * Resets all AI rate limit counters (used by automated tests).
 */
export function resetAIRateLimits(): void {
  userHourlyLimits.clear();
  userDailyLimits.clear();
  eventDailyLimits.clear();
}
