import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron-auth";
import { runReminders } from "@/features/notifications/reminders";

import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}

async function handleCron(request: NextRequest) {
  const auth = await verifyCronAuth(request);

  if (!auth.authorized) {
    const status = auth.rateLimited ? 429 : 401;
    // Generic error response with no internal details
    return NextResponse.json(
      { error: "Unauthorized" },
      { status }
    );
  }

  try {
    const summary = await runReminders();

    // Clean up expired rate limit buckets (older than 1 hour)
    let cleanedBuckets = 0;
    try {
      const oneHourAgo = new Date(Date.now() - 3600_000);
      const res = await prisma.rateLimitBucket.deleteMany({
        where: { windowStart: { lt: oneHourAgo } },
      });
      cleanedBuckets = res.count;
    } catch (cleanupErr) {
      logger.warn("Failed to cleanup expired rate limit buckets", { error: String(cleanupErr) });
    }

    return NextResponse.json({
      success: true,
      summary,
      cleanedBuckets,
    });
  } catch (error) {
    logger.error("[cron/run-reminders] Execution error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
