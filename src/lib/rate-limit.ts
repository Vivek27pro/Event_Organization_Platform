import crypto from "crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitResult extends RateLimitCheckResult {
  success: boolean; // backward-compatibility alias for allowed
  resetAt: number;   // timestamp (ms) for backward-compatibility
}

export interface RateLimitOptions {
  failClosed?: boolean;
}

export interface RateLimiter {
  check(
    key: string,
    limit: number,
    windowSeconds: number,
    options?: RateLimitOptions
  ): Promise<RateLimitResult>;
  reset?(): Promise<void>;
}

export function hashRateLimitKey(key: string, salt: string = env.RATE_LIMIT_SALT): string {
  return crypto.createHash("sha256").update(`${key}:${salt}`).digest("hex");
}

/**
 * Returns the client IP address.
 * Forwarding headers (X-Forwarded-For, X-Real-IP) are read ONLY when TRUSTED_PROXY is explicitly enabled.
 * If TRUSTED_PROXY is false (default), forwarding headers are IGNORED to prevent client IP spoofing.
 */
export function getClientIp(
  headers: Headers | Record<string, string | string[] | undefined> | null | undefined,
  fallbackRemoteIp?: string
): string {
  const isTrusted = env.TRUSTED_PROXY;

  if (isTrusted && headers) {
    let forwardedFor: string | null = null;
    let realIp: string | null = null;

    if (typeof (headers as Headers).get === "function") {
      forwardedFor = (headers as Headers).get("x-forwarded-for");
      realIp = (headers as Headers).get("x-real-ip");
    } else {
      const raw = headers as Record<string, string | string[] | undefined>;
      const f = raw["x-forwarded-for"];
      forwardedFor = Array.isArray(f) ? f[0] : f || null;
      const r = raw["x-real-ip"];
      realIp = Array.isArray(r) ? r[0] : r || null;
    }

    if (realIp && realIp.trim()) {
      return realIp.trim();
    }

    if (forwardedFor && forwardedFor.trim()) {
      // In a trusted proxy architecture, the first entry is the client's origin IP
      const first = forwardedFor.split(",")[0].trim();
      if (first) return first;
    }
  }

  if (fallbackRemoteIp && fallbackRemoteIp.trim()) {
    return fallbackRemoteIp.trim();
  }

  return "127.0.0.1";
}

/**
 * In-memory Sliding Window Rate Limiter (Dev & Test environments)
 */
export class MemoryRateLimiter implements RateLimiter {
  private store = new Map<string, { timestamps: number[] }>();

  check(
    key: string,
    limit: number,
    windowSeconds: number,
    _options?: RateLimitOptions
  ): Promise<RateLimitResult> & RateLimitResult {
    const keyHash = hashRateLimitKey(key);
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const record = this.store.get(keyHash) || { timestamps: [] };

    // Discard timestamps older than window
    record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

    let result: RateLimitResult;
    if (record.timestamps.length >= limit) {
      const oldest = record.timestamps[0];
      const resetAt = oldest + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
      result = {
        allowed: false,
        success: false,
        remaining: 0,
        retryAfterSeconds,
        resetAt,
      };
    } else {
      record.timestamps.push(now);
      this.store.set(keyHash, record);

      const remaining = Math.max(0, limit - record.timestamps.length);
      const resetAt = record.timestamps[0] + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

      result = {
        allowed: true,
        success: true,
        remaining,
        retryAfterSeconds,
        resetAt,
      };
    }

    const promise = Promise.resolve(result) as Promise<RateLimitResult> & RateLimitResult;
    Object.assign(promise, result);
    return promise;
  }

  async reset(): Promise<void> {
    this.store.clear();
  }
}

/**
 * Shared PostgreSQL Rate Limiter (Production)
 * Uses ONE atomic parameterized upsert on rate_limit_buckets table:
 * INSERT ... ON CONFLICT (key_hash) DO UPDATE ... RETURNING
 */
export class PostgresRateLimiter implements RateLimiter {
  async check(
    key: string,
    limit: number,
    windowSeconds: number,
    options?: RateLimitOptions
  ): Promise<RateLimitResult> {
    const keyHash = hashRateLimitKey(key);
    const now = new Date();
    const cutoff = new Date(now.getTime() - windowSeconds * 1000);

    try {
      // Execute single atomic parameterized UPSERT query
      const rows = await prisma.$queryRaw<Array<{ count: number; window_start: Date }>>`
        INSERT INTO "rate_limit_buckets" ("key_hash", "window_start", "count")
        VALUES (${keyHash}, ${now}, 1)
        ON CONFLICT ("key_hash") DO UPDATE
        SET
          "count" = CASE
            WHEN "rate_limit_buckets"."window_start" <= ${cutoff} THEN 1
            ELSE "rate_limit_buckets"."count" + 1
          END,
          "window_start" = CASE
            WHEN "rate_limit_buckets"."window_start" <= ${cutoff} THEN ${now}
            ELSE "rate_limit_buckets"."window_start"
          END
        RETURNING "count", "window_start";
      `;

      if (!rows || rows.length === 0) {
        throw new Error("No row returned from rate limit upsert");
      }

      const count = Number(rows[0].count);
      const windowStart = new Date(rows[0].window_start);
      const resetAt = windowStart.getTime() + windowSeconds * 1000;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now.getTime()) / 1000));

      if (count > limit) {
        return {
          allowed: false,
          success: false,
          remaining: 0,
          retryAfterSeconds,
          resetAt,
        };
      }

      return {
        allowed: true,
        success: true,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds,
        resetAt,
      };
    } catch (err) {
      // Log failure safely without personal data
      logger.error("Rate limiter store failure", {
        keyHash,
        error: err instanceof Error ? err.message : String(err),
      });

      const failClosed = options?.failClosed ?? true;
      if (failClosed) {
        return {
          allowed: false,
          success: false,
          remaining: 0,
          retryAfterSeconds: 60,
          resetAt: now.getTime() + 60_000,
        };
      }

      // Fail OPEN for read-only views when store is unreachable
      return {
        allowed: true,
        success: true,
        remaining: 1,
        retryAfterSeconds: 0,
        resetAt: now.getTime(),
      };
    }
  }

  async reset(): Promise<void> {
    await prisma.rateLimitBucket.deleteMany();
  }
}

// Select active implementation
function determineFailClosed(key: string): boolean {
  // Read-only views fail OPEN on store outages
  if (
    key.startsWith("ticket-view:") ||
    key.startsWith("explore:") ||
    key.startsWith("doc_dl:") ||
    key.startsWith("health:")
  ) {
    return false;
  }
  // Sensitive/state-modifying operations fail CLOSED
  return true;
}

export function createRateLimiter(): RateLimiter {
  if (env.RATE_LIMIT_STORE === "postgres") {
    return new PostgresRateLimiter();
  }
  return new MemoryRateLimiter();
}

export const rateLimiter: RateLimiter = createRateLimiter();

/**
 * Universal rate limit checking helper with backward compatibility for existing call sites.
 *
 * @param key Unique identifier (e.g. `login:192.168.1.1` or `checkout:1.2.3.4`)
 * @param limit Max permitted actions within window
 * @param windowMs Window duration in milliseconds (default 60,000 = 1 min)
 * @param options Optional override for failClosed behavior
 */
export function checkRateLimit(
  key: string,
  limit: number = 5,
  windowMs: number = 60_000,
  options?: RateLimitOptions
): Promise<RateLimitResult> & RateLimitResult {
  const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
  const failClosed = options?.failClosed ?? determineFailClosed(key);
  return rateLimiter.check(key, limit, windowSeconds, { failClosed }) as Promise<RateLimitResult> & RateLimitResult;
}
