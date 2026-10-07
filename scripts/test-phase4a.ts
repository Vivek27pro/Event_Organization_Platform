import { prisma } from "../src/lib/db";
import { can } from "../src/lib/permissions";
import {
  parseAndValidateCsv,
  sanitizeCsvCell,
  calculateGuestStats,
  checkCapacityAvailable,
} from "../src/features/guests/schemas";
import { hashToken, generateRawToken } from "../src/lib/tokens";
import { getEventAttentionItems } from "../src/features/events/attention";
import { logAuditEvent } from "../src/lib/audit";
import bcrypt from "bcryptjs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ Assertion failed: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function runPhase4aTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 4A TEST SUITE: GUESTS, CSV, RSVPS & ATTENTION");
  console.log("=======================================================\n");

  const now = new Date("2026-10-07T12:00:00Z");

  // ---------------------------------------------------------
  // 1. UNIT TESTS: CSV Parsing, Sanitization & Formula Injection Protection
  // ---------------------------------------------------------
  console.log("1. Testing CSV Parsing, Validation & Cell Sanitization...");

  assert(
    sanitizeCsvCell("=SUM(A1:A10)") === "'=SUM(A1:A10)",
    "sanitizeCsvCell escapes '=' formula character"
  );
  assert(
    sanitizeCsvCell("+12345") === "'+12345",
    "sanitizeCsvCell escapes '+' character"
  );
  assert(
    sanitizeCsvCell("-danger") === "'-danger",
    "sanitizeCsvCell escapes '-' character"
  );
  assert(
    sanitizeCsvCell("@exec") === "'@exec",
    "sanitizeCsvCell escapes '@' character"
  );
  assert(
    sanitizeCsvCell("Jane Doe") === "Jane Doe",
    "sanitizeCsvCell leaves normal strings unescaped"
  );

  const sampleCsv = `name,email,phone,party_size,notes
Alice Smith,alice@example.com,+15551234567,2,VIP speaker
Bob Jones,bob@example.com,,1,Dietary needs
Charlie Brown,charlie@example.com,,25,Invalid size over 20
,missingname@example.com,,1,
David Miller,not-an-email,,1,
Duplicate One,duplicate@example.com,,1,
Duplicate Two,duplicate@example.com,,1,
=Formula User,,+15551234567,1,=Formula test`;

  const csvResult = parseAndValidateCsv(sampleCsv);
  assert(csvResult.totalParsed === 8, "Parsed 8 raw CSV rows");
  assert(csvResult.validRows.length === 4, "Exactly 4 valid rows accepted (Alice, Bob, Duplicate One, Formula User)");
  assert(csvResult.invalidRows.length === 4, "Exactly 4 invalid rows flagged");
  assert(csvResult.duplicatesInFile === 1, "Duplicate email in CSV flagged");

  const formulaRow = csvResult.validRows.find((r) => r.name.includes("Formula User"));
  assert(formulaRow !== undefined, "Formula row handled");
  assert(Boolean(formulaRow && formulaRow.name.startsWith("'=")), "Formula in name was sanitized with leading quote");
  assert(Boolean(formulaRow && formulaRow.notes && formulaRow.notes.startsWith("'=")), "Formula in notes was sanitized with leading quote");

  // Verify row limit (> 1000)
  let thousandRowsCsv = "name,email,phone,party_size,notes\n";
  for (let i = 0; i < 1005; i++) {
    thousandRowsCsv += `User ${i},user${i}@example.com,,1,\n`;
  }
  let limitExceeded = false;
  try {
    parseAndValidateCsv(thousandRowsCsv);
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("1000 rows")) {
      limitExceeded = true;
    }
  }
  assert(limitExceeded, "CSV parser rejects files exceeding 1000 rows");

  // ---------------------------------------------------------
  // 2. UNIT TESTS: Headcount Math & Capacity Logic
  // ---------------------------------------------------------
  console.log("\n2. Testing Headcount Math & Capacity Logic...");

  const testGuests = [
    { status: "CONFIRMED", partySize: 3 },
    { status: "REGISTERED", partySize: 2 },
    { status: "ATTENDED", partySize: 1 },
    { status: "INVITED", partySize: 4 },
    { status: "DECLINED", partySize: 2 },
    { status: "NO_SHOW", partySize: 1 },
  ];

  const guestStats = calculateGuestStats(testGuests);
  assert(guestStats.totalGuests === 6, "Total guests count is 6");
  assert(guestStats.totalHeadcount === 13, "Total headcount sum is 13");
  assert(guestStats.activeHeadcount === 6, "Active headcount (CONFIRMED + REGISTERED + ATTENDED) is 6");
  assert(guestStats.confirmedHeadcount === 3, "Confirmed headcount is 3");
  assert(guestStats.registeredHeadcount === 2, "Registered headcount is 2");
  assert(guestStats.attendedHeadcount === 1, "Attended headcount is 1");
  assert(guestStats.invitedCount === 1, "Invited count is 1");
  assert(guestStats.declinedCount === 1, "Declined count is 1");
  assert(guestStats.noShowCount === 1, "No show count is 1");

  // Capacity check
  const capCheck1 = checkCapacityAvailable(6, 3, 10);
  assert(capCheck1.allowed === true && capCheck1.remainingCapacity === 1, "Capacity check allows 6 + 3 when maxCapacity is 10");

  const capCheck2 = checkCapacityAvailable(8, 3, 10);
  assert(capCheck2.allowed === false, "Capacity check blocks 8 + 3 when maxCapacity is 10");

  const capCheckUnlimited = checkCapacityAvailable(50, 10, null);
  assert(capCheckUnlimited.allowed === true, "Capacity check allows any headcount when maxCapacity is null");

  // ---------------------------------------------------------
  // 3. UNIT TESTS: Cryptographic Tokens & Hashing
  // ---------------------------------------------------------
  console.log("\n3. Testing Token Generation & Hashing...");

  const rawToken1 = generateRawToken();
  const rawToken2 = generateRawToken();
  assert(rawToken1.length === 64, "Raw token is a 64-char hex string (32 bytes)");
  assert(rawToken1 !== rawToken2, "Cryptographically generated tokens are unique");

  const hash1 = hashToken(rawToken1);
  const hash2 = hashToken(rawToken1);
  assert(hash1 === hash2, "hashToken is deterministic for identical input");
  assert(hash1 !== rawToken1, "Stored hash is different from the raw token");

  // ---------------------------------------------------------
  // 4. UNIT TESTS: Role-based Permissions for Guest Actions
  // ---------------------------------------------------------
  console.log("\n4. Testing Role-based Permissions for Guests...");

  const dummyEvent = {
    id: "evt-1",
    ownerId: "usr-owner",
    members: [
      { userId: "usr-owner", role: "OWNER" },
      { userId: "usr-mgr", role: "MANAGER" },
      { userId: "usr-gm", role: "GUEST_MANAGER" },
      { userId: "usr-fin", role: "FINANCE" },
      { userId: "usr-vol", role: "VOLUNTEER" },
    ],
  };

  const ownerUser = { id: "usr-owner", globalRole: "USER" };
  const mgrUser = { id: "usr-mgr", globalRole: "USER" };
  const gmUser = { id: "usr-gm", globalRole: "USER" };
  const finUser = { id: "usr-fin", globalRole: "USER" };
  const volUser = { id: "usr-vol", globalRole: "USER" };
  const nonMember = { id: "usr-stranger", globalRole: "USER" };

  // OWNER
  assert(can(ownerUser, "guest:create", dummyEvent) === true, "OWNER can create guests");
  assert(can(ownerUser, "guest:read", dummyEvent) === true, "OWNER can read guests");
  assert(can(ownerUser, "guest:delete", dummyEvent) === true, "OWNER can delete guests");
  assert(can(ownerUser, "guest:import", dummyEvent) === true, "OWNER can import guests");
  assert(can(ownerUser, "guest:invite", dummyEvent) === true, "OWNER can invite guests");

  // MANAGER
  assert(can(mgrUser, "guest:create", dummyEvent) === true, "MANAGER can create guests");
  assert(can(mgrUser, "guest:read", dummyEvent) === true, "MANAGER can read guests");
  assert(can(mgrUser, "guest:delete", dummyEvent) === true, "MANAGER can delete guests");

  // GUEST_MANAGER
  assert(can(gmUser, "guest:create", dummyEvent) === true, "GUEST_MANAGER can create guests");
  assert(can(gmUser, "guest:read", dummyEvent) === true, "GUEST_MANAGER can read guests");
  assert(can(gmUser, "guest:delete", dummyEvent) === true, "GUEST_MANAGER can delete guests");

  // FINANCE & VOLUNTEER (Blocked from guest management)
  assert(can(finUser, "guest:read", dummyEvent) === false, "FINANCE cannot read guests");
  assert(can(volUser, "guest:read", dummyEvent) === false, "VOLUNTEER cannot read guests");
  assert(can(volUser, "guest:create", dummyEvent) === false, "VOLUNTEER cannot create guests");

  // NON-MEMBER
  assert(can(nonMember, "guest:read", dummyEvent) === false, "Non-member cannot read guests");

  // ---------------------------------------------------------
  // 5. UNIT TESTS: Attention Rules 8, 9, 10
  // ---------------------------------------------------------
  console.log("\n5. Testing Attention Rules 8, 9, 10 for Guests...");

  const publishedEvent = {
    id: "evt-pub",
    status: "PUBLISHED",
    startsAt: new Date("2026-10-25T12:00:00Z"), // 18 days from now
    venueName: "City Hall",
    description: "Annual Gala",
    maxCapacity: 100,
  };
  const dummyTasks = [{ id: "t1", status: "COMPLETED" }];
  const dummySchedule = [{ id: "s1" }];

  // Rule 8: Published event starting in < 30 days with 0 guests
  let attItems = getEventAttentionItems(
    publishedEvent,
    dummyTasks,
    dummySchedule,
    [], // 0 guests
    now
  );
  assert(
    attItems.some((i) => i.id === "no_guests"),
    "Rule 8 fires: Published event starting in < 30 days with 0 guests is flagged"
  );

  // Clear Rule 8: adding guests
  const guestList1 = [{ id: "g1", status: "INVITED", partySize: 1 }];
  attItems = getEventAttentionItems(
    publishedEvent,
    dummyTasks,
    dummySchedule,
    guestList1,
    now
  );
  assert(
    !attItems.some((i) => i.id === "no_guests"),
    "Rule 8 clears: Having guests removes the no_guests flag"
  );

  // Rule 9: > 50% invited guests have not responded and event starts in < 14 days
  const soonEvent = {
    ...publishedEvent,
    startsAt: new Date("2026-10-15T12:00:00Z"), // 8 days from now (< 14 days)
  };
  const mostlyUnrespondedGuests = [
    { id: "g1", status: "INVITED", partySize: 1 },
    { id: "g2", status: "INVITED", partySize: 1 },
    { id: "g3", status: "CONFIRMED", partySize: 1 },
  ]; // 2 of 3 (66%) unresponded
  attItems = getEventAttentionItems(
    soonEvent,
    dummyTasks,
    dummySchedule,
    mostlyUnrespondedGuests,
    now
  );
  assert(
    attItems.some((i) => i.id === "low_rsvp_rate"),
    "Rule 9 fires: Over 50% invited guests unresponded within 14 days is flagged"
  );

  // Clear Rule 9: responses confirmed
  const respondedGuests = [
    { id: "g1", status: "CONFIRMED", partySize: 1 },
    { id: "g2", status: "DECLINED", partySize: 1 },
    { id: "g3", status: "CONFIRMED", partySize: 1 },
  ];
  attItems = getEventAttentionItems(
    soonEvent,
    dummyTasks,
    dummySchedule,
    respondedGuests,
    now
  );
  assert(
    !attItems.some((i) => i.id === "low_rsvp_rate"),
    "Rule 9 clears: Responses bring pending rate below 50%"
  );

  // Rule 10: Headcount at or over 90% (info), or over 100% (warning)
  const capacity95Guests = [
    { id: "g1", status: "CONFIRMED", partySize: 95 }, // 95 of 100
  ];
  attItems = getEventAttentionItems(
    publishedEvent,
    dummyTasks,
    dummySchedule,
    capacity95Guests,
    now
  );
  assert(
    attItems.some((i) => i.id === "capacity_near_limit"),
    "Rule 10 (info) fires: Headcount at 95% capacity triggers capacity_near_limit"
  );

  const capacityExceededGuests = [
    { id: "g1", status: "CONFIRMED", partySize: 105 }, // 105 of 100
  ];
  attItems = getEventAttentionItems(
    publishedEvent,
    dummyTasks,
    dummySchedule,
    capacityExceededGuests,
    now
  );
  assert(
    attItems.some((i) => i.id === "capacity_exceeded"),
    "Rule 10 (warning) fires: Headcount exceeding maxCapacity triggers capacity_exceeded"
  );

  // ---------------------------------------------------------
  // 6. DATABASE INTEGRATION: Schema, Case-Insensitive Uniqueness & Audit Logging
  // ---------------------------------------------------------
  console.log("\n6. Testing Database Integration & CRUD...");

  const passwordHash = await bcrypt.hash("Password123!", 10);
  const owner = await prisma.user.upsert({
    where: { email: "owner_phase4a@test.com" },
    update: {},
    create: {
      email: "owner_phase4a@test.com",
      name: "Owner 4A",
      passwordHash,
      globalRole: "USER",
    },
  });

  const category = await prisma.eventCategory.findFirst({ where: { isSystem: true } });

  const event = await prisma.event.create({
    data: {
      name: "Phase 4A Showcase Conference",
      categoryId: category!.id,
      ownerId: owner.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      startsAt: new Date("2026-11-15T09:00:00Z"),
      maxCapacity: 50,
      rsvpEnabled: true,
      members: {
        create: {
          userId: owner.id,
          role: "OWNER",
        },
      },
    },
  });

  // Create Guest 1
  const guest1 = await prisma.guest.create({
    data: {
      eventId: event.id,
      name: "Jane Smith",
      email: "janesmith@test.com",
      phone: "+15554443333",
      partySize: 2,
      status: "INVITED",
      source: "MANUAL",
      createdById: owner.id,
    },
  });
  assert(guest1.id !== undefined, "Guest 1 created successfully");

  // Duplicate email check (case-insensitive)
  let duplicateBlocked = false;
  try {
    await prisma.guest.create({
      data: {
        eventId: event.id,
        name: "Jane Smith Duplicate",
        email: "JANESMITH@TEST.COM",
        partySize: 1,
        source: "MANUAL",
      },
    });
  } catch {
    duplicateBlocked = true;
  }
  assert(duplicateBlocked, "Case-insensitive duplicate email in same event is strictly blocked by database");

  // Guests without email are permitted
  const noEmailGuest1 = await prisma.guest.create({
    data: {
      eventId: event.id,
      name: "Walk-in Guest 1",
      email: null,
      partySize: 1,
    },
  });
  const noEmailGuest2 = await prisma.guest.create({
    data: {
      eventId: event.id,
      name: "Walk-in Guest 2",
      email: null,
      partySize: 2,
    },
  });
  assert(
    noEmailGuest1.id !== undefined && noEmailGuest2.id !== undefined,
    "Multiple guests without email are permitted in the same event"
  );

  // RSVP status update & respondedAt timestamp
  const updatedGuest = await prisma.guest.update({
    where: { id: guest1.id },
    data: {
      status: "CONFIRMED",
      respondedAt: new Date(),
    },
  });
  assert(updatedGuest.status === "CONFIRMED", "Guest transitioned to CONFIRMED");
  assert(updatedGuest.respondedAt !== null, "respondedAt timestamp set upon RSVP");

  // Attendance Check-in
  const attendedGuest = await prisma.guest.update({
    where: { id: guest1.id },
    data: {
      status: "ATTENDED",
      attendedAt: new Date(),
    },
  });
  assert(attendedGuest.status === "ATTENDED", "Guest attendance recorded");
  assert(attendedGuest.attendedAt !== null, "attendedAt timestamp populated");

  // Guest Deletion & Audit Log Verification (Personal data omitted!)
  await prisma.guest.delete({ where: { id: guest1.id } });
  await logAuditEvent(
    owner.id,
    "GUEST_DELETED",
    "GUEST",
    guest1.id,
    {
      eventId: event.id,
      partySize: guest1.partySize,
    }
  );

  const deleteAudit = await prisma.auditLog.findFirst({
    where: { action: "GUEST_DELETED", entityId: guest1.id },
  });
  assert(deleteAudit !== null, "AuditLog created for GUEST_DELETED");
  const meta = deleteAudit?.metadata as Record<string, unknown>;
  assert(meta.email === undefined && meta.phone === undefined, "AuditLog metadata strictly excludes personal email/phone");

  // Clean up test event
  await prisma.event.delete({ where: { id: event.id } });
  console.log("  ✓ Test data cleaned up successfully");

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 4A TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("=======================================================\n");
}

runPhase4aTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
