import crypto from "crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

import { env } from "@/lib/env";

export interface CronAuthResult {
  authorized: boolean;
  error?: string;
  rateLimited?: boolean;
}

export const KNOWN_INSECURE_CRON_SECRETS = new Set([
  "dev-cron-secret-change-in-production",
  "your-secure-random-cron-secret",
  "change-me-in-production",
  "super-secret-test-cron-token-123",
  "change-me",
  "placeholder",
]);

export function isProductionCronSecretInsecure(secret?: string): boolean {
  if (!secret) return true;
  if (secret.length < 32) return true;
  if (KNOWN_INSECURE_CRON_SECRETS.has(secret.trim().toLowerCase())) return true;
  return false;
}

function buildCronResult(res: CronAuthResult): Promise<CronAuthResult> & CronAuthResult {
  const p = Promise.resolve(res) as Promise<CronAuthResult> & CronAuthResult;
  p.authorized = res.authorized;
  p.error = res.error;
  p.rateLimited = res.rateLimited;
  return p;
}

/**
 * Validates request authentication for CRON endpoints.
 * Enforces constant-time comparison on CRON_SECRET and rate limits failed attempts by IP.
 */
export function verifyCronAuth(request: Request): Promise<CronAuthResult> & CronAuthResult {
  const clientIp = getClientIp(request.headers);

  // Check rate limit on failed cron auth attempts (10 failed per minute)
  const failedRateCheck = checkRateLimit(`cron-fail:${clientIp}`, 10, 60_000);
  if ("success" in failedRateCheck && !failedRateCheck.success) {
    return buildCronResult({ authorized: false, error: "Too many failed attempts", rateLimited: true });
  }

  const configuredSecret = process.env.CRON_SECRET || env.CRON_SECRET;
  if (!configuredSecret) {
    return buildCronResult({ authorized: false, error: "CRON_SECRET not configured on server" });
  }

  // In production, refuse weak, short (<32 chars), or placeholder secrets
  if (env.NODE_ENV === "production" && isProductionCronSecretInsecure(configuredSecret)) {
    return buildCronResult({ authorized: false, error: "CRON_SECRET is insecure in production" });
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
    return buildCronResult({ authorized: false, error: "Missing secret" });
  }

  const expectedBuf = Buffer.from(configuredSecret, "utf-8");
  const providedBuf = Buffer.from(providedSecret, "utf-8");

  // Constant-time comparison
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return buildCronResult({ authorized: false, error: "Invalid secret" });
  }

  return buildCronResult({ authorized: true });
}
