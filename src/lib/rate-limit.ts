interface RateLimitRecord {
  timestamps: number[];
}

// In-memory rate limit store: key -> list of access timestamps
// NOTE: Must be replaced with a distributed store (e.g., Redis / Upstash) in production.
const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up stale entries periodically (every 5 minutes)
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      record.timestamps = record.timestamps.filter((ts) => now - ts < 300_000);
      if (record.timestamps.length === 0) {
        rateLimitStore.delete(key);
      }
    }
  }, 300_000).unref?.();
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Checks in-memory sliding-window rate limit for a specific action + IP key.
 *
 * @param key Unique key, e.g. `login:192.168.1.1`
 * @param limit Max attempts allowed in window (default 5)
 * @param windowMs Window in milliseconds (default 60,000 = 1 minute)
 */
export function checkRateLimit(
  key: string,
  limit: number = 5,
  windowMs: number = 60_000
): RateLimitResult {
  const now = Date.now();
  const record = rateLimitStore.get(key) || { timestamps: [] };

  // Remove timestamps outside window
  record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0];
    const resetAt = oldestTimestamp + windowMs;
    return {
      success: false,
      remaining: 0,
      resetAt,
    };
  }

  record.timestamps.push(now);
  rateLimitStore.set(key, record);

  return {
    success: true,
    remaining: limit - record.timestamps.length,
    resetAt: now + windowMs,
  };
}

/**
 * Extracts client IP from standard proxy and server headers.
 */
export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  const realIp = headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}
