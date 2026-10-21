/**
 * In-memory sliding-window rate limiter for Readiness Checks.
 * Limits: 30 checks per user per hour.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const userHourlyWindowMs = 60 * 60 * 1000;
const USER_HOURLY_LIMIT = 30;

const userCheckRecords = new Map<string, RateLimitRecord>();

export function checkReadinessRateLimit(userId: string): {
  success: boolean;
  error?: string;
  remaining?: number;
} {
  const now = Date.now();
  const cutoffHour = now - userHourlyWindowMs;

  const userRecord = userCheckRecords.get(userId) || { timestamps: [] };
  userRecord.timestamps = userRecord.timestamps.filter((t) => t > cutoffHour);

  if (userRecord.timestamps.length >= USER_HOURLY_LIMIT) {
    userCheckRecords.set(userId, userRecord);
    return {
      success: false,
      error: "Hourly readiness check limit reached (max 30 checks/hour). Please try again later.",
      remaining: 0,
    };
  }

  userRecord.timestamps.push(now);
  userCheckRecords.set(userId, userRecord);

  return {
    success: true,
    remaining: USER_HOURLY_LIMIT - userRecord.timestamps.length,
  };
}

export function resetReadinessRateLimits(): void {
  userCheckRecords.clear();
}
