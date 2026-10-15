import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron-auth";
import { runReminders } from "@/features/notifications/reminders";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}

async function handleCron(request: NextRequest) {
  const auth = verifyCronAuth(request);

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
    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("[cron/run-reminders] Execution error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
