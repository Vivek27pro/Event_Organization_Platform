import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { storage } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Readiness Probe: /api/health/ready
 * Checks deep dependencies:
 * - Database connectivity (SELECT 1)
 * - Storage availability
 *
 * Leaks NO version, error messages, or environment configuration.
 * Returns HTTP 200 {"status":"ok"} or HTTP 503 {"status":"degraded"}.
 * Rate limited to 60 requests per minute.
 */
export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req.headers);
  const rateLimit = await checkRateLimit(`health-ready:${clientIp}`, 60, 60_000, {
    failClosed: false,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { status: "degraded" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let dbOk = false;
  let storageOk = false;

  // 1. Check Database
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch (err) {
    logger.error("Readiness check: Database probe failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  // 2. Check Storage Provider
  try {
    // Calling listKeys validates bucket access and credentials without mutating state
    await storage.listKeys();
    storageOk = true;
  } catch (err) {
    logger.error("Readiness check: Storage probe failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  if (dbOk && storageOk) {
    return NextResponse.json(
      { status: "ok" },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      }
    );
  }

  return NextResponse.json(
    { status: "degraded" },
    {
      status: 503,
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    }
  );
}
