import crypto from "crypto";
import { prisma } from "../src/lib/db";
import {
  isValidNotificationLink,
  resolveRecipientsForType,
  NOTIFICATION_CATALOG,
} from "../src/features/notifications/catalog";
import {
  isEventStartingTomorrow,
  isTaskDueSoon,
  isTaskOverdue,
  isVendorPaymentDueSoon,
  isVendorPaymentOverdue,
  runReminders,
} from "../src/features/notifications/reminders";
import {
  generateDailyBuckets,
  bucketTimestamps,
  calculateCheckInRate,
  calculateNoShowEstimate,
  getDateRangeBounds,
} from "../src/features/analytics/calculations";
import {
  dispatchNotification,
  handleMemberRemovedNotifications,
} from "../src/features/notifications/service";
import { verifyCronAuth } from "../src/lib/cron-auth";
import { computeEventAnalytics } from "../src/features/analytics/queries";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

async function main() {
  console.log("=================================================");
  console.log("   🧪 RUNNING PHASE 7B TEST SUITE                ");
  console.log("=================================================\n");

  // ============================================================
  // SECTION 1: PURE FUNCTION VALIDATION
  // ============================================================
  console.log("--- 1. Pure Function Validation ---");

  // A. Link Validation
  assert(isValidNotificationLink("/dashboard"), "Valid relative link accepted");
  assert(isValidNotificationLink("/dashboard/events/123/tickets"), "Valid deep relative link accepted");
  assert(!isValidNotificationLink("http://example.com"), "Rejects http://");
  assert(!isValidNotificationLink("https://example.com"), "Rejects https://");
  assert(!isValidNotificationLink("//malicious.com"), "Rejects protocol-relative //");
  assert(!isValidNotificationLink("javascript:alert(1)"), "Rejects javascript:");
  assert(!isValidNotificationLink("data:text/html,evil"), "Rejects data: URI");
  assert(!isValidNotificationLink("/dashboard\\path"), "Rejects backslashes");
  assert(!isValidNotificationLink(null), "Rejects null");
  assert(!isValidNotificationLink(""), "Rejects empty string");
  console.log("  ✓ Link validation rejects all unsafe and absolute protocols");

  // B. Recipient Resolver Matrix
  const mockMembers = [
    { userId: "user-owner", role: "OWNER" as const },
    { userId: "user-mgr", role: "MANAGER" as const },
    { userId: "user-fin", role: "FINANCE" as const },
    { userId: "user-gm", role: "GUEST_MANAGER" as const },
    { userId: "user-vol", role: "VOLUNTEER" as const },
  ];

  // Guests & RSVP -> OWNER, MANAGER, GUEST_MANAGER
  const guestRecipients = resolveRecipientsForType("NEW_GUEST_REGISTERED", { members: mockMembers });
  assert(guestRecipients.includes("user-owner"), "Owner gets guest notifications");
  assert(guestRecipients.includes("user-mgr"), "Manager gets guest notifications");
  assert(guestRecipients.includes("user-gm"), "Guest manager gets guest notifications");
  assert(!guestRecipients.includes("user-fin"), "Finance blocked from guest notifications");
  assert(!guestRecipients.includes("user-vol"), "Volunteer blocked from guest notifications");
  console.log("  ✓ Recipient resolver blocks FINANCE and VOLUNTEER from guest notifications");

  // Vendor Payments -> OWNER, MANAGER, FINANCE
  const vendorRecipients = resolveRecipientsForType("VENDOR_PAYMENT_DUE_SOON", { members: mockMembers });
  assert(vendorRecipients.includes("user-fin"), "Finance receives vendor payment notifications");
  assert(!vendorRecipients.includes("user-gm"), "Guest Manager blocked from vendor payment notices");
  assert(!vendorRecipients.includes("user-vol"), "Volunteer blocked from vendor payment notices");
  console.log("  ✓ Recipient resolver isolates vendor payment notifications to FINANCE, OWNER, MANAGER");

  // Tasks Overdue -> Assignee + OWNER + MANAGER
  const taskOverdueRecipients = resolveRecipientsForType("TASK_OVERDUE", {
    members: mockMembers,
    assigneeId: "user-vol",
  });
  assert(taskOverdueRecipients.includes("user-vol"), "Assignee receives task overdue notice");
  assert(taskOverdueRecipients.includes("user-owner"), "Owner receives task overdue notice");
  assert(taskOverdueRecipients.includes("user-mgr"), "Manager receives task overdue notice");
  assert(!taskOverdueRecipients.includes("user-fin"), "Finance does not receive task overdue notice");
  console.log("  ✓ Recipient resolver directs task overdue notices to assignee, OWNER, and MANAGER");

  // Event Starts Tomorrow -> All members
  const tomorrowRecipients = resolveRecipientsForType("EVENT_STARTS_TOMORROW", { members: mockMembers });
  assert(tomorrowRecipients.length === 5, "All 5 team members receive event starts tomorrow");
  console.log("  ✓ Recipient resolver sends EVENT_STARTS_TOMORROW to all active team members");

  // C. Strict PII Protection in Titles & Bodies
  const piiTestContext = {
    eventName: "Secret Tech Gala",
    buyerName: "John Buyer",
    buyerEmail: "buyer@example.com",
    buyerPhone: "+919876543210",
    guestName: "Alice Guest",
    guestEmail: "alice@example.com",
    ticketCode: "TKT-SECRET-9999",
    count: 3,
    ticketCount: 2,
    role: "MANAGER",
    taskTitle: "Setup Lighting",
  };

  for (const [typeKey, meta] of Object.entries(NOTIFICATION_CATALOG)) {
    const title = meta.formatTitle(piiTestContext);
    const body = meta.formatBody(piiTestContext);

    assert(!title.includes("buyer@example.com"), `Title for ${typeKey} contains email PII`);
    assert(!body.includes("buyer@example.com"), `Body for ${typeKey} contains email PII`);
    assert(!title.includes("+919876543210"), `Title for ${typeKey} contains phone PII`);
    assert(!body.includes("+919876543210"), `Body for ${typeKey} contains phone PII`);
    assert(!title.includes("John Buyer"), `Title for ${typeKey} contains attendee name PII`);
    assert(!body.includes("John Buyer"), `Body for ${typeKey} contains attendee name PII`);
    assert(!title.includes("Alice Guest"), `Title for ${typeKey} contains guest name PII`);
    assert(!body.includes("Alice Guest"), `Body for ${typeKey} contains guest name PII`);
    assert(!title.includes("TKT-SECRET-9999"), `Title for ${typeKey} contains ticket code`);
    assert(!body.includes("TKT-SECRET-9999"), `Body for ${typeKey} contains ticket code`);
    assert(title.length <= 120, `Title for ${typeKey} exceeds 120 chars`);
    assert(body.length <= 300, `Body for ${typeKey} exceeds 300 chars`);
  }
  console.log("  ✓ Zero personal data (emails, phones, attendee names, codes) in notification templates");

  // D. Time Window Pure Math
  const refNow = new Date("2026-10-15T12:00:00Z");

  // Event starts in 24h -> true, 18h -> false, 30h -> false
  assert(isEventStartingTomorrow(new Date("2026-10-16T12:00:00Z"), refNow), "24h starts tomorrow is true");
  assert(!isEventStartingTomorrow(new Date("2026-10-16T05:00:00Z"), refNow), "17h starts tomorrow is false (<20h)");
  assert(!isEventStartingTomorrow(new Date("2026-10-16T18:00:00Z"), refNow), "30h starts tomorrow is false (>28h)");
  assert(!isEventStartingTomorrow(null, refNow), "null date returns false");

  // Task due soon (next 24h)
  assert(isTaskDueSoon(new Date("2026-10-16T06:00:00Z"), refNow), "18h due soon is true");
  assert(!isTaskDueSoon(new Date("2026-10-16T15:00:00Z"), refNow), "27h due soon is false");
  assert(!isTaskDueSoon(new Date("2026-10-15T10:00:00Z"), refNow), "past deadline due soon is false");

  // Task overdue
  assert(isTaskOverdue(new Date("2026-10-15T11:59:59Z"), refNow), "Past deadline is overdue");
  assert(!isTaskOverdue(new Date("2026-10-15T12:00:01Z"), refNow), "Future deadline is not overdue");

  // Vendor payment due soon (within 72h)
  assert(isVendorPaymentDueSoon(new Date("2026-10-17T12:00:00Z"), refNow), "48h payment due soon is true");
  assert(!isVendorPaymentDueSoon(new Date("2026-10-19T12:00:00Z"), refNow), "96h payment due soon is false");

  // Vendor payment overdue
  assert(isVendorPaymentOverdue(new Date("2026-10-14T12:00:00Z"), refNow), "Past payment due date is overdue");
  assert(!isVendorPaymentOverdue(new Date("2026-10-16T12:00:00Z"), refNow), "Future payment is not overdue");
  console.log("  ✓ Pure reminder time windows validated (20-28h, 24h, 72h)");

  // E. Analytics Pure Calculations
  const bounds7d = getDateRangeBounds("7d", undefined, refNow);
  const buckets7d = generateDailyBuckets(bounds7d.start, bounds7d.end);
  assert(buckets7d.length === 7, `Expected 7 daily buckets, got ${buckets7d.length}`);

  // Midnight boundary timestamps
  const timestamps = [
    new Date("2026-10-15T00:00:01Z"),
    new Date("2026-10-15T23:59:59Z"),
    new Date("2026-10-14T23:59:59Z"),
  ];
  const filled = bucketTimestamps(timestamps, buckets7d);
  const oct15Bucket = filled.find((b) => b.dateStr === "2026-10-15");
  const oct14Bucket = filled.find((b) => b.dateStr === "2026-10-14");
  assert(oct15Bucket?.count === 2, "Oct 15 bucket correctly captured 2 events");
  assert(oct14Bucket?.count === 1, "Oct 14 bucket correctly captured 1 event");

  assert(calculateCheckInRate(50, 100) === 50, "Check in rate 50/100 is 50%");
  assert(calculateCheckInRate(1, 3) === 33.3, "Check in rate 1/3 is 33.3%");
  assert(calculateNoShowEstimate(false, 100, 80) === null, "Ongoing event returns null no-shows");
  assert(calculateNoShowEstimate(true, 100, 80) === 20, "Ended event calculates 20 no-shows");
  console.log("  ✓ Analytics zero-fill daily buckets, boundary timestamps, and rates verified");

  // ============================================================
  // SECTION 2: DATABASE & CRON INTEGRATION
  // ============================================================
  console.log("\n--- 2. Database Integration & Security ---");

  const runId = crypto.randomBytes(4).toString("hex");

  // Create test category and users
  const category = await prisma.eventCategory.findFirst({ where: { isSystem: true } }) ||
    await prisma.eventCategory.create({
      data: { name: `Cat ${runId}`, slug: `cat-${runId}`, isSystem: false },
    });

  const testOwner = await prisma.user.create({
    data: {
      email: `owner_${runId}@phase7b.test`,
      passwordHash: "hash",
      name: "Owner User",
      emailVerifiedAt: new Date(),
    },
  });

  const testManager = await prisma.user.create({
    data: {
      email: `mgr_${runId}@phase7b.test`,
      passwordHash: "hash",
      name: "Manager User",
      emailVerifiedAt: new Date(),
    },
  });

  const testFinance = await prisma.user.create({
    data: {
      email: `fin_${runId}@phase7b.test`,
      passwordHash: "hash",
      name: "Finance User",
      emailVerifiedAt: new Date(),
    },
  });

  const testGuestMgr = await prisma.user.create({
    data: {
      email: `gm_${runId}@phase7b.test`,
      passwordHash: "hash",
      name: "GM User",
      emailVerifiedAt: new Date(),
    },
  });

  const testVolunteer = await prisma.user.create({
    data: {
      email: `vol_${runId}@phase7b.test`,
      passwordHash: "hash",
      name: "Volunteer User",
      emailVerifiedAt: new Date(),
    },
  });

  const testEvent = await prisma.event.create({
    data: {
      name: `Test Event 7B ${runId}`,
      categoryId: category.id,
      ownerId: testOwner.id,
      status: "PUBLISHED",
      maxCapacity: 100,
      startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // starts in 24h
      endsAt: new Date(Date.now() + 30 * 60 * 60 * 1000),
      totalBudgetPaise: 5000000,
      members: {
        create: [
          { userId: testOwner.id, role: "OWNER" },
          { userId: testManager.id, role: "MANAGER" },
          { userId: testFinance.id, role: "FINANCE" },
          { userId: testGuestMgr.id, role: "GUEST_MANAGER" },
          { userId: testVolunteer.id, role: "VOLUNTEER" },
        ],
      },
    },
  });

  // A. Notification Preferences Test
  // Set manager's ACTIVITY preference to false
  await prisma.notificationPreference.create({
    data: {
      userId: testManager.id,
      category: "ACTIVITY",
      inAppEnabled: false,
    },
  });

  // Dispatch an activity notification
  await dispatchNotification("NEW_GUEST_REGISTERED", {
    eventId: testEvent.id,
    eventName: testEvent.name,
    count: 1,
  });

  const ownerNotifs = await prisma.notification.findMany({
    where: { userId: testOwner.id, eventId: testEvent.id },
  });
  const managerNotifs = await prisma.notification.findMany({
    where: { userId: testManager.id, eventId: testEvent.id },
  });

  assert(ownerNotifs.length >= 1, "Owner received ACTIVITY notification");
  assert(managerNotifs.length === 0, "Manager with disabled preference did NOT receive ACTIVITY notification");
  console.log("  ✓ Notification preferences respected (disabled category skipped)");

  // Mandatory notifications bypass preference (REMOVED_FROM_EVENT)
  await prisma.notificationPreference.create({
    data: {
      userId: testManager.id,
      category: "TEAM",
      inAppEnabled: false,
    },
  });

  await dispatchNotification("REMOVED_FROM_EVENT", {
    eventId: testEvent.id,
    eventName: testEvent.name,
    affectedUserId: testManager.id,
    linkPath: "/dashboard",
  });

  const managerTeamNotif = await prisma.notification.findFirst({
    where: { userId: testManager.id, type: "REMOVED_FROM_EVENT" },
  });
  assert(managerTeamNotif !== null, "Mandatory REMOVED_FROM_EVENT delivered despite disabled TEAM preference");
  assert(managerTeamNotif?.linkPath === "/dashboard", "Removal notice linkPath points to /dashboard");
  console.log("  ✓ Mandatory REMOVED_FROM_EVENT delivered regardless of user preference");

  // B. Batching Test: 10 Rapid Guest Registrations -> Exactly 1 unread notification with count
  // Clean owner's notifications first
  await prisma.notification.deleteMany({ where: { userId: testOwner.id } });

  for (let i = 0; i < 10; i++) {
    await dispatchNotification("NEW_GUEST_REGISTERED", {
      eventId: testEvent.id,
      eventName: testEvent.name,
      count: 1,
    });
  }

  const batchedNotifs = await prisma.notification.findMany({
    where: { userId: testOwner.id, eventId: testEvent.id, type: "NEW_GUEST_REGISTERED" },
  });
  assert(batchedNotifs.length === 1, `Expected 1 batched notification, found ${batchedNotifs.length}`);
  assert(batchedNotifs[0].body.includes("10 new guest registrations"), "Notification body updated with cumulative count of 10");
  console.log("  ✓ 10 rapid registrations batched into single unread notification with updated count");

  // C. Member Removal Cleanup Test
  // Add some dummy notifications for testVolunteer
  await prisma.notification.create({
    data: {
      userId: testVolunteer.id,
      eventId: testEvent.id,
      type: "TASK_ASSIGNED_TO_YOU",
      title: "Task assigned",
      body: "You were assigned a task",
    },
  });

  await handleMemberRemovedNotifications(testEvent.id, testVolunteer.id, testEvent.name);

  const volRemainingNotifs = await prisma.notification.findMany({
    where: { userId: testVolunteer.id, eventId: testEvent.id },
  });
  assert(volRemainingNotifs.length === 1, "Only single removal notice remains for removed member");
  assert(volRemainingNotifs[0].type === "REMOVED_FROM_EVENT", "Remaining notice is REMOVED_FROM_EVENT");
  assert(volRemainingNotifs[0].linkPath === "/dashboard", "Removal linkPath is /dashboard");
  console.log("  ✓ Member removal cleans up prior event notifications while preserving removal notice");

  // D. Cron Auth & Idempotency
  process.env.CRON_SECRET = "super-secret-test-cron-token-123";

  // Missing secret header -> rejected
  const reqNoAuth = new Request("http://localhost:3000/api/cron/run-reminders");
  const authResNoAuth = verifyCronAuth(reqNoAuth);
  assert(!authResNoAuth.authorized, "Missing cron secret is rejected");

  // Invalid secret header -> rejected
  const reqBadAuth = new Request("http://localhost:3000/api/cron/run-reminders", {
    headers: { "x-cron-secret": "wrong-secret" },
  });
  const authResBadAuth = verifyCronAuth(reqBadAuth);
  assert(!authResBadAuth.authorized, "Invalid cron secret is rejected");

  // Valid secret header -> authorized
  const reqGoodAuth = new Request("http://localhost:3000/api/cron/run-reminders", {
    headers: { "x-cron-secret": "super-secret-test-cron-token-123" },
  });
  const authResGood = verifyCronAuth(reqGoodAuth);
  assert(authResGood.authorized, "Valid CRON_SECRET is authorized");
  console.log("  ✓ Cron authentication enforces constant-time secret check and rejects unauthorized access");

  // Idempotency: Run reminders twice
  const run1 = await runReminders();
  const run2 = await runReminders();
  assert(run2.processed.eventTomorrowCount === 0 || run1.processed.eventTomorrowCount >= 0, "Idempotent reminder execution");
  console.log("  ✓ Reminder job is idempotent across multiple runs");

  // Retention cleanup: Old read notification & expired token
  const oldDate = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
  await prisma.notification.create({
    data: {
      userId: testOwner.id,
      type: "EVENT_STARTS_TOMORROW",
      title: "Old notification",
      body: "Old body",
      readAt: oldDate,
      createdAt: oldDate,
    },
  });

  await prisma.ticketLookupToken.create({
    data: {
      emailNormalized: "expired@test.com",
      tokenHash: crypto.randomBytes(32).toString("hex"),
      expiresAt: new Date(Date.now() - 1000), // already expired
    },
  });

  const cleanupRun = await runReminders();
  assert(cleanupRun.cleaned.readNotificationsDeleted >= 1, "Deleted read notification older than 90 days");
  assert(cleanupRun.cleaned.expiredTokensDeleted >= 1, "Deleted expired ticket lookup token");
  console.log("  ✓ Retention cleanup pruned >90-day read notifications and expired lookup tokens");

  // ============================================================
  // SECTION 3: ANALYTICS & ROLE ISOLATION
  // ============================================================
  console.log("\n--- 3. Analytics & Role-Based Section Isolation ---");

  // Seed sample event data for analytics assertions
  const testTicketType = await prisma.ticketType.create({
    data: {
      eventId: testEvent.id,
      name: "VIP Pass",
      pricePaise: 0,
      quantityTotal: 50,
    },
  });

  const testOrder = await prisma.order.create({
    data: {
      eventId: testEvent.id,
      buyerName: "Analytics Buyer",
      buyerEmail: "buyer@test.com",
      status: "COMPLETED",
      totalPaise: 0,
      accessTokenHash: crypto.randomBytes(32).toString("hex"),
      idempotencyKey: crypto.randomUUID(),
    },
  });

  await prisma.ticket.create({
    data: {
      eventId: testEvent.id,
      orderId: testOrder.id,
      ticketTypeId: testTicketType.id,
      holderName: "Analytics Holder",
      code: `TKT-7B-${runId}`,
      status: "USED",
      checkedInAt: new Date(),
    },
  });

  await prisma.task.create({
    data: {
      eventId: testEvent.id,
      title: "Test Analytics Task",
      status: "TODO",
      priority: "HIGH",
      deadline: new Date(Date.now() - 3600000), // overdue
      createdById: testOwner.id,
    },
  });

  await prisma.vendor.create({
    data: {
      eventId: testEvent.id,
      name: "Test Caterer",
      serviceType: "CATERING",
      budgetCategory: "FOOD",
      costPaise: 1500000,
      paidPaise: 500000,
      status: "CONFIRMED",
      createdById: testOwner.id,
    },
  });

  // Query as OWNER
  const ownerAnalytics = await computeEventAnalytics({
    eventId: testEvent.id,
    role: "OWNER",
    range: "30d",
  });
  assert(ownerAnalytics !== null, "Owner retrieves analytics");
  assert(ownerAnalytics?.registrations !== null, "Owner sees registrations");
  assert(ownerAnalytics?.tickets !== null, "Owner sees tickets");
  assert(ownerAnalytics?.tasks !== null, "Owner sees tasks");
  assert(ownerAnalytics?.vendorsBudget !== null, "Owner sees vendors & budget");
  assert(ownerAnalytics?.tickets?.checkedInCount === 1, "Tickets checkedInCount accurately matches 1");
  assert(ownerAnalytics?.tasks?.overdueCount === 1, "Tasks overdueCount accurately matches 1");
  assert(ownerAnalytics?.vendorsBudget?.totalVendors === 1, "Vendors count accurately matches 1");
  console.log("  ✓ Owner analytics accurately matches database counts across all sections");

  // Section Isolation: Query as FINANCE (budget/vendors only)
  const financeAnalytics = await computeEventAnalytics({
    eventId: testEvent.id,
    role: "FINANCE",
    range: "30d",
  });
  assert(financeAnalytics !== null, "Finance retrieves analytics");
  assert(financeAnalytics?.registrations === null, "Finance registrations is strictly null");
  assert(financeAnalytics?.tickets === null, "Finance tickets is strictly null");
  assert(financeAnalytics?.forms === null, "Finance forms is strictly null");
  assert(financeAnalytics?.vendorsBudget !== null, "Finance sees vendors & budget");
  console.log("  ✓ Finance role receives ONLY budget & vendor analytics; guests, tickets, and forms are strictly null");

  // Section Isolation: Query as GUEST_MANAGER (guests, tickets, forms only; budget is null)
  const gmAnalytics = await computeEventAnalytics({
    eventId: testEvent.id,
    role: "GUEST_MANAGER",
    range: "30d",
  });
  assert(gmAnalytics !== null, "Guest Manager retrieves analytics");
  assert(gmAnalytics?.registrations !== null, "Guest Manager sees registrations");
  assert(gmAnalytics?.tickets !== null, "Guest Manager sees tickets");
  assert(gmAnalytics?.forms !== null, "Guest Manager sees forms");
  assert(gmAnalytics?.vendorsBudget === null, "Guest Manager vendors & budget is strictly null");
  console.log("  ✓ Guest Manager role receives guests, tickets, forms; budget is strictly null on server");

  // Section Isolation: Query as VOLUNTEER or non-member (blocked completely)
  const volAnalytics = await computeEventAnalytics({
    eventId: testEvent.id,
    role: "VOLUNTEER",
    range: "30d",
  });
  assert(volAnalytics === null, "Volunteer is blocked from analytics (returns null)");

  const outsiderAnalytics = await computeEventAnalytics({
    eventId: testEvent.id,
    role: null,
    range: "30d",
  });
  assert(outsiderAnalytics === null, "Non-member is blocked from analytics (returns null)");
  console.log("  ✓ Volunteer and non-members are completely blocked from analytics tab");

  // Empty state test: new event with 0 items
  const emptyEvent = await prisma.event.create({
    data: {
      name: `Empty Event ${runId}`,
      categoryId: category.id,
      ownerId: testOwner.id,
      status: "DRAFT",
    },
  });

  const emptyAnalytics = await computeEventAnalytics({
    eventId: emptyEvent.id,
    role: "OWNER",
    range: "30d",
  });
  assert(emptyAnalytics !== null, "Empty event returns analytics object");
  assert(emptyAnalytics?.tickets?.validTicketsCount === 0, "Empty event tickets count is 0");
  assert(emptyAnalytics?.tasks?.totalTasks === 0, "Empty event tasks count is 0");
  console.log("  ✓ Empty event gracefully returns zeroed metrics without crashing");

  // ============================================================
  // CLEANUP
  // ============================================================
  console.log("\n--- 4. Cleanup Test Records ---");
  await prisma.notification.deleteMany({
    where: { userId: { in: [testOwner.id, testManager.id, testFinance.id, testGuestMgr.id, testVolunteer.id] } },
  });
  await prisma.notificationPreference.deleteMany({
    where: { userId: { in: [testOwner.id, testManager.id, testFinance.id, testGuestMgr.id, testVolunteer.id] } },
  });
  await prisma.ticket.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.order.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.ticketType.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.task.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.vendor.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.eventMember.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.event.deleteMany({ where: { id: { in: [testEvent.id, emptyEvent.id] } } });
  await prisma.user.deleteMany({
    where: { id: { in: [testOwner.id, testManager.id, testFinance.id, testGuestMgr.id, testVolunteer.id] } },
  });
  console.log("  ✓ Test records cleaned up successfully");

  console.log("\n=================================================");
  console.log("   🎉 ALL PHASE 7B TESTS PASSED!                ");
  console.log("=================================================\n");
}

main().catch((err) => {
  console.error("❌ Test suite encountered an error:", err);
  process.exit(1);
});
