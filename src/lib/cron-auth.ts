import crypto from "crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export interface CronAuthResult {
  authorized: boolean;
  error?: string;
  rateLimited?: boolean;
}

const INSECURE_CRON_PLACEHOLDERS = new Set([
  "dev-cron-secret-change-in-production",
  "change-me-in-production",
  "your-secure-random-cron-secret",
  "super-secret-test-cron-token-123",
  "dev-secret-change-in-production",
  "change-me",
  "your-secret-here",
]);

export function isStrongCronSecret(secret?: string | null): boolean {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < 32) return false;
  if (INSECURE_CRON_PLACEHOLDERS.has(trimmed)) return false;
  return true;
}

/**
 * Validates request authentication for CRON endpoints.
 * Enforces constant-time comparison on CRON_SECRET and rate limits failed attempts by IP.
 */
export function verifyCronAuth(request: Request): CronAuthResult {
  const clientIp = getClientIp(request.headers);

  // Check rate limit on failed cron auth attempts (10 failed per minute)
  const failedRateCheck = checkRateLimit(`cron-fail:${clientIp}`, 10, 60_000);
  if (!failedRateCheck.success) {
    return { authorized: false, error: "Too many failed attempts", rateLimited: true };
  }

  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret) {
    return { authorized: false, error: "CRON_SECRET not configured on server" };
  }

  // In production, reject missing, weak (<32 chars), or placeholder secrets
  if (process.env.NODE_ENV === "production" && !isStrongCronSecret(configuredSecret)) {
    console.error("[CRON_AUTH] Refusing execution: CRON_SECRET is weak or placeholder in production.");
    return { authorized: false, error: "Insecure server configuration" };
  }

  // Support 'CRON_SECRET: <token>', 'x-cron-secret: <token>', and 'Authorization: Bearer <token>'
  const authHeader = request.headers.get("authorization");
  const xCronHeader = request.headers.get("x-cron-secret");
  const directCronHeader = request.headers.get("cron-secret");

  let providedSecret = "";
  if (directCronHeader) {
    providedSecret = directCronHeader.trim();
  } else if (authHeader && authHeader.startsWith("Bearer ")) {
    providedSecret = authHeader.slice(7).trim();
  } else if (xCronHeader) {
    providedSecret = xCronHeader.trim();
  }

  if (!providedSecret) {
    return { authorized: false, error: "Missing secret" };
  }

  const expectedBuf = Buffer.from(configuredSecret, "utf-8");
  const providedBuf = Buffer.from(providedSecret, "utf-8");

  // Constant-time comparison
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return { authorized: false, error: "Invalid secret" };
  }

  return { authorized: true };
}
