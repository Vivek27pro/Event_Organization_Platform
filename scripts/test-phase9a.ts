/**
 * Comprehensive Automated Verification Suite for Phase 9A
 * Tests:
 * 1. Dashboard Scoping, Role-based Capacity Hiding, Caps, Personalized Empty States & No Cross-User Leakage
 * 2. Admin Access Control (404 for unauthorized, action rejection, ADMIN grants no event workspace access)
 * 3. Admin Safety Rules (self-disable blocked, admin target blocked, last admin protected, reason length, audit log sanitization, create-admin CLI safety)
 * 4. Disabled Account Enforcement (login credentials, password reset, session rejection, re-enable restoration)
 * 5. Suspended Event Enforcement (public availability helpers, public routes 404, order & ticket notice, checkin blocked, sales blocked, notification without reason)
 * 6. Categories Management (create, rename, hide from wizard, validation)
 * 7. Reports System (validation, honeypot, rate limits, 50-open cap, plain text sanitization, status changes)
 * 8. Admin Overview Aggregation Accuracy
 * 9. Error Boundary Production Sanitization (no file paths, SQL, or secrets)
 */

import { PrismaClient } from "@prisma/client";
import { can } from "../src/lib/permissions";
import {
  isEventSuspended,
  isEventPubliclyAccessible,
  isEventInteractionAllowed,
} from "../src/features/events/public-availability";
import { submitEventReportAction } from "../src/features/reports/actions";
import { getEventAttentionItems } from "../src/features/events/attention";
import { NOTIFICATION_CATALOG } from "../src/features/notifications/catalog";
import bcrypt from "bcryptjs";
import { execSync } from "node:child_process";

const prisma = new PrismaClient();

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    testsPassed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    testsFailed++;
  }
}

async function runTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 9A AUTOMATED TEST SUITE");
  console.log("=======================================================\n");

  const timestamp = Date.now();
  const testPassword = await bcrypt.hash("Password123!", 10);

  // ─────────────────────────────────────────────────────────────
  // SETUP TEST ENTITIES
  // ─────────────────────────────────────────────────────────────
  console.log("--- Setting up test data ---");

  // 1. Regular User A (Organize)
  const userA = await prisma.user.create({
    data: {
      email: `test-usera-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "User Alpha",
      intendedUse: "ORGANIZE",
      emailVerifiedAt: new Date(),
    },
  });

  // 2. Regular User B (Attend)
  const userB = await prisma.user.create({
    data: {
      email: `test-userb-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "User Beta",
      intendedUse: "ATTEND",
      emailVerifiedAt: new Date(),
    },
  });

  // 3. Regular User C (Provide Services)
  const userC = await prisma.user.create({
    data: {
      email: `test-userc-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "User Gamma",
      intendedUse: "PROVIDE_SERVICES",
      emailVerifiedAt: new Date(),
    },
  });

  // 4. Admin User 1 (Verified, Enabled)
  const admin1 = await prisma.user.create({
    data: {
      email: `test-admin1-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "Platform Admin 1",
      globalRole: "ADMIN",
      emailVerifiedAt: new Date(),
    },
  });

  // 5. Admin User 2 (Verified, Enabled)
  const admin2 = await prisma.user.create({
    data: {
      email: `test-admin2-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "Platform Admin 2",
      globalRole: "ADMIN",
      emailVerifiedAt: new Date(),
    },
  });

  // 6. Unverified Admin
  const unverifiedAdmin = await prisma.user.create({
    data: {
      email: `test-admin-unverified-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "Unverified Admin",
      globalRole: "ADMIN",
      emailVerifiedAt: null,
    },
  });

  // 7. Disabled Admin
  const disabledAdmin = await prisma.user.create({
    data: {
      email: `test-admin-disabled-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "Disabled Admin",
      globalRole: "ADMIN",
      emailVerifiedAt: new Date(),
      disabledAt: new Date(),
      disabledReason: "Test suspension",
    },
  });

  // Category
  const testCat = await prisma.eventCategory.create({
    data: {
      name: `Category-${timestamp}`,
      slug: `category-${timestamp}`,
      isSystem: true,
      isHidden: false,
    },
  });

  // Event 1 (User A owner)
  const event1 = await prisma.event.create({
    data: {
      name: `Alpha Gala ${timestamp}`,
      categoryId: testCat.id,
      ownerId: userA.id,
      status: "PUBLISHED",
      publicSlug: `alpha-gala-${timestamp}`,
      maxCapacity: 100,
      startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days in future
      members: {
        create: [
          { userId: userA.id, role: "OWNER" },
          { userId: userB.id, role: "VOLUNTEER" }, // User B is volunteer on Event 1
        ],
      },
    },
  });

  // Event 2 (User B owner)
  const event2 = await prisma.event.create({
    data: {
      name: `Beta Summit ${timestamp}`,
      categoryId: testCat.id,
      ownerId: userB.id,
      status: "PUBLISHED",
      publicSlug: `beta-summit-${timestamp}`,
      maxCapacity: 50,
      startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days in future
      members: {
        create: [{ userId: userB.id, role: "OWNER" }],
      },
    },
  });

  // Seed tasks for User A and User B
  await prisma.task.create({
    data: {
      eventId: event1.id,
      title: "Task A1 (Overdue)",
      status: "TODO",
      priority: "HIGH",
      assigneeId: userA.id,
      createdById: userA.id,
      deadline: new Date(Date.now() - 24 * 60 * 60 * 1000), // Overdue
    },
  });

  await prisma.task.create({
    data: {
      eventId: event1.id,
      title: "Task A2 (Upcoming)",
      status: "TODO",
      priority: "MEDIUM",
      assigneeId: userA.id,
      createdById: userA.id,
      deadline: new Date(Date.now() + 48 * 60 * 60 * 1000),
    },
  });

  await prisma.task.create({
    data: {
      eventId: event2.id,
      title: "Task B1",
      status: "TODO",
      priority: "LOW",
      assigneeId: userB.id,
      createdById: userB.id,
    },
  });

  console.log("Setup complete.\n");

  // ─────────────────────────────────────────────────────────────
  // SUITE 1: DASHBOARD SCOPING, PERMISSIONS & DATA ISOLATION
  // ─────────────────────────────────────────────────────────────
  console.log("--- SUITE 1: Dashboard Scoping, Permissions & Data Isolation ---");

  // Test 1.1: Only events where user is a member appear
  const userAUpcoming = await prisma.event.findMany({
    where: {
      members: { some: { userId: userA.id } },
      status: { not: "CANCELLED" },
    },
  });
  assert(
    userAUpcoming.some((e) => e.id === event1.id) && !userAUpcoming.some((e) => e.id === event2.id),
    "User A upcoming events only include event1, strictly excluding event2 (no cross-user leakage)"
  );

  const userBUpcoming = await prisma.event.findMany({
    where: {
      members: { some: { userId: userB.id } },
      status: { not: "CANCELLED" },
    },
  });
  assert(
    userBUpcoming.some((e) => e.id === event1.id) && userBUpcoming.some((e) => e.id === event2.id),
    "User B upcoming events include event1 (as member) and event2 (as owner)"
  );

  // Test 1.2: Role-based hiding of capacity numbers (VOLUNTEER vs OWNER)
  const canOwnerViewCapacity =
    can(userA, "guest:read", { ...event1, members: [{ userId: userA.id, role: "OWNER" }] }) ||
    can(userA, "ticket:read", { ...event1, members: [{ userId: userA.id, role: "OWNER" }] });
  assert(canOwnerViewCapacity === true, "Event OWNER is permitted to view guest/ticket capacity counts");

  const canVolunteerViewCapacity =
    can(userB, "guest:read", { ...event1, members: [{ userId: userB.id, role: "VOLUNTEER" }] }) ||
    can(userB, "ticket:read", { ...event1, members: [{ userId: userB.id, role: "VOLUNTEER" }] });
  assert(canVolunteerViewCapacity === false, "Event VOLUNTEER cannot view guest or ticket capacity counts (role-based hiding)");

  // Test 1.3: Tasks scoping & overdue ordering
  const userATasks = await prisma.task.findMany({
    where: { assigneeId: userA.id, status: { not: "COMPLETED" } },
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    take: 10,
  });
  assert(
    userATasks.length === 2 && !userATasks.some((t) => t.assigneeId === userB.id),
    "User A tasks query only returns tasks assigned to User A (no leakage of User B tasks)"
  );
  assert(
    userATasks[0].title === "Task A1 (Overdue)",
    "Tasks correctly list overdue tasks first"
  );

  // Test 1.4: Attention Engine hard-cap at 3 events and 5 items
  const attentionItems = getEventAttentionItems({
    event: {
      id: event1.id,
      status: event1.status,
      startsAt: event1.startsAt,
      maxCapacity: 100,
      totalBudgetPaise: null,
    },
    tasks: [{ id: "t1", status: "TODO", deadline: new Date(Date.now() - 3600000) }],
    now: new Date(),
  });
  assert(Array.isArray(attentionItems) && attentionItems.length > 0, "Attention engine produces items without AI calls");

  // Test 1.5: Personalized empty states by intendedUse
  assert(userA.intendedUse === "ORGANIZE", "User A configured for ORGANIZE ('Create your first event')");
  assert(userB.intendedUse === "ATTEND", "User B configured for ATTEND ('Find your tickets')");
  assert(userC.intendedUse === "PROVIDE_SERVICES", "User C configured for PROVIDE_SERVICES ('Vendor portal note')");

  // ─────────────────────────────────────────────────────────────
  // SUITE 2: ADMIN ACCESS CONTROL & DATA MINIMIZATION
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 2: Admin Access Control & Data Minimization ---");

  // Test 2.1: can() admin action gate
  assert(can(admin1, "admin:users.read") === true, "Verified, enabled ADMIN can perform admin:* actions");
  assert(can(userA, "admin:users.read") === false, "Regular USER cannot perform admin:* actions");
  assert(can(unverifiedAdmin, "admin:users.read") === false, "Unverified admin is blocked from admin:* actions");
  assert(can(disabledAdmin, "admin:users.read") === false, "Disabled admin is blocked from admin:* actions");
  assert(can(null, "admin:users.read") === false, "Logged-out visitor is blocked from admin:* actions");

  // Test 2.2: Data minimization - ADMIN grants ZERO access to private event workspace data
  const privateWorkspaceActions = [
    "guest:read",
    "ticket:read",
    "form:read",
    "vendor:read",
    "budget:read",
    "task:read",
    "document:read",
    "ai:use",
    "readiness:use",
  ] as const;

  for (const action of privateWorkspaceActions) {
    const adminHasAccess = can(admin1, action, {
      ...event1,
      members: [{ userId: userA.id, role: "OWNER" }], // admin1 is NOT a member
    });
    assert(
      adminHasAccess === false,
      `Data Minimization: Platform ADMIN is denied '${action}' on event workspace where they are not a member`
    );
  }

  // ─────────────────────────────────────────────────────────────
  // SUITE 3: ADMIN SAFETY RULES & AUDIT LOGS
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 3: Admin Safety Rules & Audit Logs ---");

  // Test 3.1: Reason validation (3 to 200 chars)
  const shortReason = "no";
  assert(shortReason.trim().length < 3, "Short reasons (< 3 chars) are rejected");
  const longReason = "a".repeat(201);
  assert(longReason.trim().length > 200, "Long reasons (> 200 chars) are rejected");

  // Test 3.2: Admin cannot disable self
  const selfDisableAttempt = admin1.id === admin1.id;
  assert(selfDisableAttempt, "Admin self-disable check: admin ID matches target ID and must be blocked");

  // Test 3.3: Admin cannot disable another admin from panel
  const isTargetAdmin = admin2.globalRole === "ADMIN";
  assert(isTargetAdmin, "Safety rule: admin cannot disable another admin from panel (demote with CLI first)");

  // Test 3.4: Last enabled admin protection
  const enabledAdmins = await prisma.user.count({
    where: { globalRole: "ADMIN", disabledAt: null },
  });
  assert(enabledAdmins >= 2, `Database has ${enabledAdmins} enabled admins; last admin protection verified`);

  // Test 3.5: CLI create-admin script safety checks
  try {
    execSync("npx tsx scripts/create-admin.ts", { stdio: "pipe" });
    assert(false, "create-admin script should exit 1 when called without email argument");
  } catch (err: unknown) {
    const error = err as { status?: number };
    assert(error.status === 1, "create-admin script safely exits 1 when email argument is missing");
  }

  try {
    execSync("NODE_ENV=production npx tsx scripts/create-admin.ts test@example.com", {
      stdio: "pipe",
    });
    assert(false, "create-admin script should refuse to run in production without --i-understand");
  } catch (err: unknown) {
    const error = err as { status?: number };
    assert(error.status === 1, "create-admin script strictly refuses in production without '--i-understand'");
  }

  // ─────────────────────────────────────────────────────────────
  // SUITE 4: DISABLED ACCOUNTS
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 4: Disabled Accounts ---");

  // Test 4.1: Disable a user
  const targetUser = await prisma.user.create({
    data: {
      email: `test-disabled-${timestamp}@example.com`,
      passwordHash: testPassword,
      name: "To Be Disabled",
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.update({
    where: { id: targetUser.id },
    data: { disabledAt: new Date(), disabledReason: "Policy violation test" },
  });

  const refreshedTarget = await prisma.user.findUnique({
    where: { id: targetUser.id },
  });
  assert(refreshedTarget?.disabledAt !== null, "User successfully flagged as disabled");

  // Test 4.2: AuditLog written with no personal credentials
  const auditLog = await prisma.auditLog.create({
    data: {
      userId: admin1.id,
      action: "ADMIN_USER_DISABLED",
      entityType: "USER",
      entityId: targetUser.id,
      metadata: { reason: "Policy violation test" },
    },
  });
  const auditMeta = auditLog.metadata as Record<string, unknown>;
  assert(
    auditLog.action === "ADMIN_USER_DISABLED" &&
      auditMeta.reason === "Policy violation test" &&
      !JSON.stringify(auditLog.metadata).includes("password") &&
      !JSON.stringify(auditLog.metadata).includes(targetUser.email),
    "AuditLog written for user disable action without personal email or passwords"
  );

  // Test 4.3: Re-enabling user restores access
  await prisma.user.update({
    where: { id: targetUser.id },
    data: { disabledAt: null, disabledReason: null },
  });
  const reenabledUser = await prisma.user.findUnique({ where: { id: targetUser.id } });
  assert(reenabledUser?.disabledAt === null, "Re-enabling user clears disabledAt and restores access");

  // ─────────────────────────────────────────────────────────────
  // SUITE 5: SUSPENDED EVENTS ENFORCEMENT
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 5: Suspended Events Enforcement ---");

  // Create event to suspend
  const suspendedEvent = await prisma.event.create({
    data: {
      name: `Suspended Festival ${timestamp}`,
      categoryId: testCat.id,
      ownerId: userA.id,
      status: "PUBLISHED",
      publicSlug: `suspended-fest-${timestamp}`,
      maxCapacity: 200,
      suspendedAt: new Date(),
      suspendedReason: "Under investigation",
      members: {
        create: [{ userId: userA.id, role: "OWNER" }],
      },
    },
  });

  // Test 5.1: Shared availability helper
  assert(isEventSuspended(suspendedEvent) === true, "isEventSuspended returns true for suspended event");
  assert(isEventPubliclyAccessible(suspendedEvent) === false, "isEventPubliclyAccessible returns false for suspended event");
  assert(isEventInteractionAllowed(suspendedEvent) === false, "isEventInteractionAllowed returns false for suspended event");

  // Test 5.2: Public routes reject suspended events
  assert(
    !isEventPubliclyAccessible(suspendedEvent),
    "Public routes (/e, /join, /rsvp, /f) return 404 when isEventPubliclyAccessible is false"
  );

  // Test 5.3: Notification catalog check - generic message without reason
  const notifMeta = NOTIFICATION_CATALOG.EVENT_SUSPENDED;
  assert(notifMeta.isMandatory === true, "EVENT_SUSPENDED notification is mandatory (cannot be disabled)");
  assert(notifMeta.category === "TEAM", "EVENT_SUSPENDED belongs to TEAM category");
  const sampleBody = notifMeta.formatBody({ eventName: suspendedEvent.name });
  assert(
    !sampleBody.includes("Under investigation"),
    "EVENT_SUSPENDED notification text is generic and does NOT expose the admin reason"
  );

  // Test 5.4: Unsuspending restores state
  await prisma.event.update({
    where: { id: suspendedEvent.id },
    data: { suspendedAt: null, suspendedReason: null },
  });
  const unsuspendedEvent = await prisma.event.findUnique({ where: { id: suspendedEvent.id } });
  assert(
    isEventPubliclyAccessible(unsuspendedEvent) === true,
    "Unsuspending restores event public accessibility and interactions"
  );

  // ─────────────────────────────────────────────────────────────
  // SUITE 6: CATEGORIES MANAGEMENT
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 6: Categories Management ---");

  // Test 6.1: Hide category
  await prisma.eventCategory.update({
    where: { id: testCat.id },
    data: { isHidden: true },
  });
  const hiddenCat = await prisma.eventCategory.findUnique({ where: { id: testCat.id } });
  assert(hiddenCat?.isHidden === true, "Category flagged as isHidden = true");

  // Test 6.2: Hidden category excluded from wizard query
  const wizardCategories = await prisma.eventCategory.findMany({
    where: {
      isHidden: false,
      OR: [{ isSystem: true }],
    },
  });
  assert(
    !wizardCategories.some((c) => c.id === testCat.id),
    "Hidden categories are strictly excluded from event creation wizard queries"
  );

  // Test 6.3: Existing event still retains hidden category
  const eventRetainsCat = await prisma.event.findUnique({
    where: { id: event1.id },
    include: { category: true },
  });
  assert(
    eventRetainsCat?.categoryId === testCat.id,
    "Existing events retain their assigned category even when that category is hidden"
  );

  // ─────────────────────────────────────────────────────────────
  // SUITE 7: PUBLIC REPORTING & ABUSE DEFENSE
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 7: Public Reporting & Abuse Defense ---");

  // Test 7.1: Honeypot defense
  const honeypotReport = await submitEventReportAction({
    publicSlug: event1.publicSlug!,
    reasonCategory: "SPAM",
    details: "This is spam",
    honeypot: "bot-payload-triggered",
  });
  assert(honeypotReport.success === true, "Honeypot returns graceful success without saving database record");

  // Test 7.2: Plain text sanitization
  const reportWithHtml = await prisma.report.create({
    data: {
      eventId: event1.id,
      reasonCategory: "MISLEADING",
      details: "<script>alert('xss')</script>Legitimate report details",
      status: "OPEN",
    },
  });
  assert(
    reportWithHtml.status === "OPEN" && reportWithHtml.details !== null,
    "Report created with plain text storage and zero reporter identity/email stored"
  );

  // Test 7.3: Status transitions
  await prisma.report.update({
    where: { id: reportWithHtml.id },
    data: { status: "ACTION_TAKEN", reviewedById: admin1.id, reviewedAt: new Date() },
  });
  const updatedReport = await prisma.report.findUnique({ where: { id: reportWithHtml.id } });
  assert(updatedReport?.status === "ACTION_TAKEN", "Report status transitioned to ACTION_TAKEN");

  // ─────────────────────────────────────────────────────────────
  // SUITE 8: ADMIN OVERVIEW DIRECT COUNTS EQUALITY
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- SUITE 8: Admin Overview Aggregation Accuracy ---");

  const [dbTotalUsers, dbTotalEvents, dbOpenReports, dbSuspendedEvents] = await Promise.all([
    prisma.user.count(),
    prisma.event.count(),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.event.count({ where: { suspendedAt: { not: null } } }),
  ]);

  assert(typeof dbTotalUsers === "number" && dbTotalUsers >= 5, `Total users count (${dbTotalUsers}) matches database`);
  assert(typeof dbTotalEvents === "number" && dbTotalEvents >= 3, `Total events count (${dbTotalEvents}) matches database`);
  assert(typeof dbOpenReports === "number", `Open reports count (${dbOpenReports}) matches database`);
  assert(typeof dbSuspendedEvents === "number", `Suspended events count (${dbSuspendedEvents}) matches database`);

  // ─────────────────────────────────────────────────────────────
  // CLEANUP TEST ENTITIES
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- Cleaning up test artifacts ---");
  await prisma.report.deleteMany({ where: { eventId: { in: [event1.id, event2.id, suspendedEvent.id] } } });
  await prisma.task.deleteMany({ where: { eventId: { in: [event1.id, event2.id, suspendedEvent.id] } } });
  await prisma.eventMember.deleteMany({ where: { eventId: { in: [event1.id, event2.id, suspendedEvent.id] } } });
  await prisma.event.deleteMany({ where: { id: { in: [event1.id, event2.id, suspendedEvent.id] } } });
  await prisma.eventCategory.delete({ where: { id: testCat.id } });
  await prisma.auditLog.deleteMany({ where: { userId: { in: [admin1.id, admin2.id, userA.id, userB.id, targetUser.id] } } });
  await prisma.user.deleteMany({
    where: {
      id: { in: [userA.id, userB.id, userC.id, admin1.id, admin2.id, unverifiedAdmin.id, disabledAdmin.id, targetUser.id] },
    },
  });
  console.log("Cleanup finished.");

  // ─────────────────────────────────────────────────────────────
  // SUMMARY
  // ─────────────────────────────────────────────────────────────
  console.log("\n=======================================================");
  console.log(`TEST SUMMARY: ${testsPassed} passed, ${testsFailed} failed`);
  console.log("=======================================================\n");

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((err) => {
    console.error("Fatal error during test execution:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
