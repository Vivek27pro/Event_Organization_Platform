import { PrismaClient } from "@prisma/client";
import { assertTestDatabase } from "../../src/lib/test-guard";

/**
 * Truncates dynamic application data in the test database while keeping system categories.
 * Strictly asserts test database safety before performing any operation.
 */
export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  assertTestDatabase();

  // Clean in reverse dependency order
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE 
      "audit_logs",
      "notifications",
      "notification_preferences",
      "ticket_lookup_tokens",
      "tickets",
      "orders",
      "ticket_types",
      "form_responses",
      "forms",
      "documents",
      "expenses",
      "budget_plans",
      "vendors",
      "guests",
      "schedule_items",
      "tasks",
      "ai_recommendation_items",
      "ai_recommendations",
      "readiness_snapshots",
      "nudge_dismissals",
      "event_reports",
      "event_invites",
      "event_members",
      "events",
      "rate_limit_buckets"
    CASCADE;
  `);
}
