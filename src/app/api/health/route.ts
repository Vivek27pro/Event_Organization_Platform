import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Liveness Probe: /api/health
 * Returns {"status":"ok"} if the application process is running.
 * Fast, stateless, and leaks no infrastructure details.
 */
export async function GET() {
  return NextResponse.json(
    { status: "ok" },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
