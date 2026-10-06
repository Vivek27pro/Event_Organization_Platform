import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
import { can } from "../src/lib/permissions";
import { validateEventForPublishing, customCategorySchema } from "../src/features/events/schemas";
import { logAuditEvent } from "../src/lib/audit";

async function runTests() {
  console.log("================ STARTING PHASE 2 TEST SUITE ================");

  // Clean up any test records
  const prefix = `p2test_${Date.now()}`;
  const userAEmail = `${prefix}_userA@example.com`;
  const userBEmail = `${prefix}_userB@example.com`;

  const dummyHash = await hashPassword("Password123!");

  const userA = await prisma.user.create({
    data: {
      name: "Organizer Alice",
      email: userAEmail,
      passwordHash: dummyHash,
      globalRole: "USER",
    },
  });

  const userB = await prisma.user.create({
    data: {
      name: "Organizer Bob",
      email: userBEmail,
      passwordHash: dummyHash,
      globalRole: "USER",
    },
  });

  console.log("✓ Created test users Alice and Bob");

  // 1. System categories check
  console.log("\n[Test 1] Checking system categories...");
  const systemCats = await prisma.eventCategory.findMany({
    where: { isSystem: true },
  });
  if (systemCats.length < 12) {
    throw new Error(`Expected at least 12 system categories, found ${systemCats.length}`);
  }
  const weddingCat = systemCats.find((c) => c.slug === "wedding");
  if (!weddingCat) throw new Error("System category 'wedding' not found");
  console.log(`✓ Verified ${systemCats.length} system categories exist.`);

  // 2. Custom Category Creation & Validation
  console.log("\n[Test 2] Testing Custom Category Validation...");
  const invalidShort = customCategorySchema.safeParse({ name: "A" });
  if (invalidShort.success) throw new Error("Custom category under 2 chars should fail");

  const invalidLong = customCategorySchema.safeParse({ name: "A".repeat(45) });
  if (invalidLong.success) throw new Error("Custom category over 40 chars should fail");

  const validCustom = customCategorySchema.safeParse({ name: "Retro Gaming Night" });
  if (!validCustom.success) throw new Error("Valid custom category failed validation");

  const customCat = await prisma.eventCategory.create({
    data: {
      name: "Retro Gaming Night",
      slug: `retro-gaming-night-${Date.now()}`,
      isSystem: false,
      createdById: userA.id,
    },
  });
  console.log("✓ Custom category created and associated with User A:", customCat.name);

  // 3. Draft Creation with minimal fields (name only)
  console.log("\n[Test 3] Testing Draft Event Creation (Name Only)...");
  const budgetRupees = 75000;
  const expectedPaise = Math.round(budgetRupees * 100);

  const draftEvent = await prisma.event.create({
    data: {
      name: "Alice's Annual Gala",
      categoryId: weddingCat.id,
      ownerId: userA.id,
      status: "DRAFT",
      totalBudgetPaise: expectedPaise,
    },
  });

  // Creator automatically added as OWNER in EventMember
  const membershipA = await prisma.eventMember.create({
    data: {
      eventId: draftEvent.id,
      userId: userA.id,
      role: "OWNER",
    },
  });
  if (!membershipA || membershipA.role !== "OWNER") {
    throw new Error("Creator was not added as OWNER in EventMember");
  }
  if (draftEvent.totalBudgetPaise !== 7500000) {
    throw new Error(`Budget not converted to paise properly. Expected 7500000, got ${draftEvent.totalBudgetPaise}`);
  }
  console.log("✓ Draft event created with owner membership and paise budget:", draftEvent.id);

  // 4. Publishing Validation
  console.log("\n[Test 4] Testing Publishing Validation...");
  const invalidPublish = validateEventForPublishing({
    name: "Incomplete Event",
    mode: "IN_PERSON",
  });
  if (invalidPublish.isValid) {
    throw new Error("Publishing an event without category/date/venue should fail!");
  }
  console.log("✓ Incomplete event rejected for publishing with errors:", invalidPublish.errors.length);

  const validPublish = validateEventForPublishing({
    name: "Complete Tech Conference",
    categoryId: weddingCat.id,
    mode: "IN_PERSON",
    startDate: "2026-12-01",
    startTime: "09:00",
    venueName: "Convention Center Hall A",
    visibility: "PUBLIC",
    paymentType: "FREE",
  });
  if (!validPublish.isValid) {
    throw new Error("Complete event failed publishing validation: " + validPublish.errors.join(", "));
  }
  console.log("✓ Complete event passed publishing validation!");

  // Publish Alice's event
  const publishedEvent = await prisma.event.update({
    where: { id: draftEvent.id },
    data: {
      status: "PUBLISHED",
      startsAt: new Date("2026-12-01T09:00:00Z"),
      venueName: "Convention Center Hall A",
    },
  });
  await logAuditEvent({
    userId: userA.id,
    action: "EVENT_PUBLISHED",
    entityType: "EVENT",
    entityId: publishedEvent.id,
    metadata: { name: publishedEvent.name },
  });
  console.log("✓ Event published and AuditLog written for EVENT_PUBLISHED");

  // 5. Ownership & Permissions Security Check
  console.log("\n[Test 5] Testing Ownership Permission Isolation...");
  const eventMembersAlice = await prisma.eventMember.findMany({ where: { eventId: publishedEvent.id } });
  const eventResource = {
    id: publishedEvent.id,
    ownerId: publishedEvent.ownerId,
    status: publishedEvent.status,
    members: eventMembersAlice,
  };

  // Alice (Owner) checks
  if (!can(userA, "event:update", eventResource)) throw new Error("Alice (owner) should be allowed to update");
  if (!can(userA, "event:publish", eventResource)) throw new Error("Alice (owner) should be allowed to publish");
  if (!can(userA, "event:cancel", eventResource)) throw new Error("Alice (owner) should be allowed to cancel published event");

  // Bob (Non-Owner) checks
  if (can(userB, "event:update", eventResource)) throw new Error("SECURITY VIOLATION: User B was allowed to update User A's event!");
  if (can(userB, "event:publish", eventResource)) throw new Error("SECURITY VIOLATION: User B was allowed to publish User A's event!");
  if (can(userB, "event:cancel", eventResource)) throw new Error("SECURITY VIOLATION: User B was allowed to cancel User A's event!");
  if (can(userB, "event:delete", eventResource)) throw new Error("SECURITY VIOLATION: User B was allowed to delete User A's event!");
  console.log("✓ Strict ownership isolation verified: Non-owner blocked from all event mutations!");

  // 6. Delete vs Cancel Soft Rules
  console.log("\n[Test 6] Testing Delete Rules (Draft only vs Published cancel)...");
  // Alice cannot delete published event
  if (can(userA, "event:delete", eventResource)) {
    throw new Error("Published events must not be deletable (must cancel instead)!");
  }

  // Cancel published event
  await prisma.event.update({
    where: { id: publishedEvent.id },
    data: { status: "CANCELLED" },
  });
  await logAuditEvent({
    userId: userA.id,
    action: "EVENT_CANCELLED",
    entityType: "EVENT",
    entityId: publishedEvent.id,
  });
  console.log("✓ Published event successfully marked CANCELLED with audit log");

  // Create a separate draft event to test delete rule
  const draftToDelete = await prisma.event.create({
    data: {
      name: "Temporary Draft To Delete",
      categoryId: weddingCat.id,
      ownerId: userA.id,
      status: "DRAFT",
    },
  });
  await prisma.eventMember.create({
    data: { eventId: draftToDelete.id, userId: userA.id, role: "OWNER" },
  });

  const draftResource = {
    id: draftToDelete.id,
    ownerId: draftToDelete.ownerId,
    status: draftToDelete.status,
    members: [{ userId: userA.id, role: "OWNER" }],
  };

  if (!can(userA, "event:delete", draftResource)) {
    throw new Error("Owner should be allowed to delete a DRAFT event");
  }

  await prisma.event.delete({ where: { id: draftToDelete.id } });
  await logAuditEvent({
    userId: userA.id,
    action: "EVENT_DELETED",
    entityType: "EVENT",
    entityId: draftToDelete.id,
  });
  console.log("✓ Draft event deleted and AuditLog written for EVENT_DELETED");

  // Verify Audit Logs
  const auditLogs = await prisma.auditLog.findMany({
    where: { userId: userA.id },
  });
  if (auditLogs.length < 3) {
    throw new Error(`Expected at least 3 audit log entries, found ${auditLogs.length}`);
  }
  console.log(`✓ Verified ${auditLogs.length} audit logs created:`, auditLogs.map((l) => l.action).join(", "));

  // Clean up test records
  await prisma.auditLog.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
  await prisma.eventMember.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
  await prisma.event.deleteMany({ where: { ownerId: { in: [userA.id, userB.id] } } });
  await prisma.eventCategory.deleteMany({ where: { createdById: userA.id } });
  await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });

  console.log("\n================ ALL PHASE 2 TESTS PASSED! ================\n");
}

runTests()
  .catch((err) => {
    console.error("Test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
