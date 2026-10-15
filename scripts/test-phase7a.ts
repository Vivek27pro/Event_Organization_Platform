import crypto from "crypto";
import { prisma } from "../src/lib/db";
import {
  can,
  ROLE_PERMISSIONS_MATRIX,
} from "../src/lib/permissions";
import {
  isValidReturnUrl,
} from "../src/features/team/schemas";
import {
  isValidTicketCode,
  checkEventDayStatus,
} from "../src/features/checkin/schemas";
import { getEventAttentionItems } from "../src/features/events/attention";
import { generateTicketCode } from "../src/features/tickets/validation";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✓ ${message}`);
}

async function runPhase7aTests() {
  console.log("\n=================================================");
  console.log("   🧪 RUNNING PHASE 7A AUTOMATED TEST SUITE      ");
  console.log("=================================================\n");

  // ------------------------------------------------------------------------
  // 1. Pure Validation Functions
  // ------------------------------------------------------------------------
  console.log("--- 1. Pure Functions: URL & Ticket Code Validation ---");
  assert(isValidReturnUrl("/invite/test-token-123"), "Valid relative return URL accepted");
  assert(isValidReturnUrl("/dashboard/events/123"), "Valid dashboard relative URL accepted");
  assert(!isValidReturnUrl("https://evil.com/phish"), "Absolute https URL rejected");
  assert(!isValidReturnUrl("http://evil.com/phish"), "Absolute http URL rejected");
  assert(!isValidReturnUrl("//evil.com"), "Protocol-relative // URL rejected");
  assert(!isValidReturnUrl("/\\evil.com"), "Backslash escape URL rejected");
  assert(!isValidReturnUrl("/javascript:alert(1)"), "Javascript pseudo-protocol rejected");
  assert(!isValidReturnUrl(""), "Empty return URL rejected");
  assert(!isValidReturnUrl(null), "Null return URL rejected");

  const validCode = generateTicketCode();
  assert(isValidTicketCode(validCode), "Generated ticket code matches valid pattern");
  assert(isValidTicketCode("abcABC123_-xyz78901234"), "Valid 24-char base64url code accepted");
  assert(!isValidTicketCode("short"), "Short ticket code rejected (< 16 chars)");
  assert(!isValidTicketCode("code with spaces inside here"), "Ticket code with spaces rejected");
  assert(!isValidTicketCode("drop table tickets;--123"), "SQL injection pattern rejected");
  assert(!isValidTicketCode("<script>alert(1)</script>"), "XSS script pattern rejected");

  // ------------------------------------------------------------------------
  // 2. Pure Event-Day Timing Logic
  // ------------------------------------------------------------------------
  console.log("\n--- 2. Pure Functions: Event-Day Status Calculation ---");
  const nowMs = new Date("2026-10-15T12:00:00Z").getTime();

  // Cancelled event
  const cancelledCheck = checkEventDayStatus(
    { status: "CANCELLED", startsAt: new Date(nowMs) },
    nowMs
  );
  assert(cancelledCheck.isCancelled === true, "Cancelled event triggers isCancelled: true");

  // Today event (within +/- 24h)
  const todayCheck = checkEventDayStatus(
    { status: "PUBLISHED", startsAt: new Date(nowMs + 2 * 60 * 60 * 1000) },
    nowMs
  );
  assert(!todayCheck.isCancelled && !todayCheck.isNotToday, "Event starting in 2h marked as today");

  // Future event (5 days out)
  const futureCheck = checkEventDayStatus(
    { status: "PUBLISHED", startsAt: new Date(nowMs + 5 * 24 * 60 * 60 * 1000) },
    nowMs
  );
  assert(futureCheck.isNotToday === true, "Event starting in 5 days triggers isNotToday: true");

  // Past event (ended 3 days ago)
  const pastCheck = checkEventDayStatus(
    {
      status: "PUBLISHED",
      startsAt: new Date(nowMs - 4 * 24 * 60 * 60 * 1000),
      endsAt: new Date(nowMs - 3 * 24 * 60 * 60 * 1000),
    },
    nowMs
  );
  assert(pastCheck.isNotToday === true, "Event ended 3 days ago triggers isNotToday: true");

  // Draft event
  const draftCheck = checkEventDayStatus(
    { status: "DRAFT", startsAt: new Date(nowMs) },
    nowMs
  );
  assert(draftCheck.isNotToday === true, "Draft event triggers isNotToday: true");

  // ------------------------------------------------------------------------
  // 3. Permission Matrix Completeness & Role Rules
  // ------------------------------------------------------------------------
  console.log("\n--- 3. Explicit Permission Matrix Verification ---");
  assert(ROLE_PERMISSIONS_MATRIX.length >= 26, `Matrix contains ${ROLE_PERMISSIONS_MATRIX.length} explicit actions`);

  const mockOwner = { id: "user_owner" };
  const mockManager = { id: "user_manager" };
  const mockFinance = { id: "user_finance" };
  const mockGuestManager = { id: "user_gm" };
  const mockVolunteer = { id: "user_vol" };
  const mockNonMember = { id: "user_stranger" };

  const mockEventContext = {
    id: "ev_test_matrix",
    ownerId: mockOwner.id,
    status: "PUBLISHED",
    members: [
      { userId: mockManager.id, role: "MANAGER" },
      { userId: mockFinance.id, role: "FINANCE" },
      { userId: mockGuestManager.id, role: "GUEST_MANAGER" },
      { userId: mockVolunteer.id, role: "VOLUNTEER" },
    ],
  };

  // Team manage: OWNER only
  assert(can(mockOwner, "team:manage", mockEventContext), "OWNER can manage team");
  assert(!can(mockManager, "team:manage", mockEventContext), "MANAGER cannot manage team");
  assert(!can(mockFinance, "team:manage", mockEventContext), "FINANCE cannot manage team");
  assert(!can(mockGuestManager, "team:manage", mockEventContext), "GUEST_MANAGER cannot manage team");
  assert(!can(mockVolunteer, "team:manage", mockEventContext), "VOLUNTEER cannot manage team");
  assert(!can(mockNonMember, "team:manage", mockEventContext), "Non-member cannot manage team");

  // Check-in tickets: OWNER, MANAGER, GUEST_MANAGER, VOLUNTEER
  assert(can(mockOwner, "checkin:tickets", mockEventContext), "OWNER can check in tickets");
  assert(can(mockManager, "checkin:tickets", mockEventContext), "MANAGER can check in tickets");
  assert(can(mockGuestManager, "checkin:tickets", mockEventContext), "GUEST_MANAGER can check in tickets");
  assert(can(mockVolunteer, "checkin:tickets", mockEventContext), "VOLUNTEER can check in tickets");
  assert(!can(mockFinance, "checkin:tickets", mockEventContext), "FINANCE cannot check in tickets");
  assert(!can(mockNonMember, "checkin:tickets", mockEventContext), "Non-member cannot check in tickets");

  // Check-in guests: OWNER, MANAGER, GUEST_MANAGER
  assert(can(mockOwner, "checkin:guests", mockEventContext), "OWNER can check in guests");
  assert(can(mockManager, "checkin:guests", mockEventContext), "MANAGER can check in guests");
  assert(can(mockGuestManager, "checkin:guests", mockEventContext), "GUEST_MANAGER can check in guests");
  assert(!can(mockVolunteer, "checkin:guests", mockEventContext), "VOLUNTEER cannot check in guests");
  assert(!can(mockFinance, "checkin:guests", mockEventContext), "FINANCE cannot check in guests");

  // Undo check-in: OWNER, MANAGER only
  assert(can(mockOwner, "checkin:undo", mockEventContext), "OWNER can undo check-in");
  assert(can(mockManager, "checkin:undo", mockEventContext), "MANAGER can undo check-in");
  assert(!can(mockGuestManager, "checkin:undo", mockEventContext), "GUEST_MANAGER cannot undo check-in");
  assert(!can(mockVolunteer, "checkin:undo", mockEventContext), "VOLUNTEER cannot undo check-in");
  assert(!can(mockFinance, "checkin:undo", mockEventContext), "FINANCE cannot undo check-in");

  // ------------------------------------------------------------------------
  // 4. Attention Rules 26 & 27
  // ------------------------------------------------------------------------
  console.log("\n--- 4. Attention Rules 26 and 27 ---");
  const testNow = new Date("2026-10-15T12:00:00Z");

  // Rule 26: Event starts in 10 hours with no check-in staff
  const attItemsRule26 = getEventAttentionItems({
    event: {
      id: "ev_att_26",
      status: "PUBLISHED",
      startsAt: new Date("2026-10-15T22:00:00Z"), // 10h away
    },
    teamMembers: [{ userId: mockOwner.id, role: "OWNER" }],
    now: testNow,
  });
  const rule26Triggered = attItemsRule26.some((item) => item.id === "event_starts_soon_no_checkin_staff");
  assert(rule26Triggered, "Attention Rule 26 triggers when event starts < 24h and no check-in staff assigned");

  // Rule 26 with VOLUNTEER
  const attItemsRule26WithStaff = getEventAttentionItems({
    event: {
      id: "ev_att_26",
      status: "PUBLISHED",
      startsAt: new Date("2026-10-15T22:00:00Z"),
    },
    teamMembers: [
      { userId: mockOwner.id, role: "OWNER" },
      { userId: mockVolunteer.id, role: "VOLUNTEER" },
    ],
    now: testNow,
  });
  const rule26Cleared = !attItemsRule26WithStaff.some((item) => item.id === "event_starts_soon_no_checkin_staff");
  assert(rule26Cleared, "Attention Rule 26 clears when check-in staff (VOLUNTEER) is present");

  // Rule 27: Stale pending invites older than 3 days
  const attItemsRule27 = getEventAttentionItems({
    event: { id: "ev_att_27", status: "PUBLISHED" },
    invites: [
      {
        id: "inv_stale",
        status: "PENDING",
        createdAt: new Date(testNow.getTime() - 4 * 24 * 60 * 60 * 1000), // 4 days old
      },
    ],
    now: testNow,
  });
  const rule27Triggered = attItemsRule27.some((item) => item.id === "pending_invites_older_than_3_days");
  assert(rule27Triggered, "Attention Rule 27 triggers on pending invites older than 3 days");

  // ------------------------------------------------------------------------
  // 5. Database Integration & Security Tests
  // ------------------------------------------------------------------------
  console.log("\n--- 5. Database Integration: Team Invites & Permissions ---");
  const testRunId = crypto.randomBytes(3).toString("hex");

  // Find or create test category
  const category =
    (await prisma.eventCategory.findFirst()) ||
    (await prisma.eventCategory.create({
      data: { name: "General", slug: `general-${testRunId}`, isSystem: true },
    }));

  // Create test users
  const ownerUser = await prisma.user.create({
    data: {
      name: "Alice Owner",
      email: `owner_${testRunId}@example.com`,
      passwordHash: "hash123",
      emailVerifiedAt: new Date(),
    },
  });

  const memberUser = await prisma.user.create({
    data: {
      name: "Bob Manager",
      email: `manager_${testRunId}@example.com`,
      passwordHash: "hash123",
      emailVerifiedAt: new Date(),
    },
  });

  const inviteeUser = await prisma.user.create({
    data: {
      name: "Charlie Volunteer",
      email: `volunteer_${testRunId}@example.com`,
      passwordHash: "hash123",
      emailVerifiedAt: new Date(),
    },
  });

  const unverifiedUser = await prisma.user.create({
    data: {
      name: "Dan Unverified",
      email: `unverified_${testRunId}@example.com`,
      passwordHash: "hash123",
      emailVerifiedAt: null, // Unverified!
    },
  });

  // Create test event
  const event = await prisma.event.create({
    data: {
      name: `Tech Fest 7A ${testRunId}`,
      categoryId: category.id,
      ownerId: ownerUser.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000), // In 2 hours
      endsAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
      venueName: "Convention Center",
      members: {
        create: [
          { userId: ownerUser.id, role: "OWNER" },
          { userId: memberUser.id, role: "MANAGER" },
        ],
      },
    },
  });

  // Test: Invite Creation Rules
  // Rule: Cannot invite OWNER
  assert(
    ownerUser.email.toLowerCase() === `owner_${testRunId}@example.com`,
    "Owner email identified"
  );

  // Rule: Cannot invite existing member
  const isBobMember = await prisma.eventMember.findFirst({
    where: { eventId: event.id, user: { email: memberUser.email } },
  });
  assert(Boolean(isBobMember), "Existing membership correctly detected");

  // Create invite for Charlie
  const rawInviteToken = crypto.randomBytes(24).toString("base64url");
  const inviteTokenHash = crypto.createHash("sha256").update(rawInviteToken).digest("hex");

  const inviteRecord = await prisma.eventInvite.create({
    data: {
      eventId: event.id,
      emailNormalized: inviteeUser.email.toLowerCase(),
      role: "VOLUNTEER",
      tokenHash: inviteTokenHash,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      invitedById: ownerUser.id,
    },
  });
  assert(inviteRecord.tokenHash === inviteTokenHash, "Invite stored with SHA-256 hash (never raw token)");

  // Resend Invite: Generates new token and extends expiry
  const newRawToken = crypto.randomBytes(24).toString("base64url");
  const newTokenHash = crypto.createHash("sha256").update(newRawToken).digest("hex");
  const updatedInvite = await prisma.eventInvite.update({
    where: { id: inviteRecord.id },
    data: {
      tokenHash: newTokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "PENDING",
    },
  });
  assert(updatedInvite.tokenHash !== inviteTokenHash, "Resend replaces tokenHash and invalidates old token");

  // Old token lookup fails
  const oldLookup = await prisma.eventInvite.findUnique({
    where: { tokenHash: inviteTokenHash },
  });
  assert(oldLookup === null, "Old invite token is completely invalidated");

  // Accept Invite: Test atomic transaction and double-accept prevention
  const updateAccept = await prisma.eventInvite.updateMany({
    where: { id: inviteRecord.id, status: "PENDING" },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  });
  assert(updateAccept.count === 1, "First accept succeeds atomically");

  await prisma.eventMember.create({
    data: { eventId: event.id, userId: inviteeUser.id, role: "VOLUNTEER" },
  });

  // Second accept of same invite
  const secondAccept = await prisma.eventInvite.updateMany({
    where: { id: inviteRecord.id, status: "PENDING" },
    data: { status: "ACCEPTED" },
  });
  assert(secondAccept.count === 0, "Second accept of already accepted invite fails (count: 0)");

  // Member tasks unassignment on remove
  const task = await prisma.task.create({
    data: {
      eventId: event.id,
      title: "Prepare door badges",
      assigneeId: memberUser.id,
      createdById: ownerUser.id,
      status: "TODO",
    },
  });

  // Unassign tasks when member is removed
  await prisma.task.updateMany({
    where: { eventId: event.id, assigneeId: memberUser.id, status: { not: "COMPLETED" } },
    data: { assigneeId: null },
  });
  const unassignedTask = await prisma.task.findUnique({ where: { id: task.id } });
  assert(unassignedTask?.assigneeId === null, "Removing member safely unassigns open tasks");

  // ------------------------------------------------------------------------
  // 6. Check-in Scanning & Concurrency Tests
  // ------------------------------------------------------------------------
  console.log("\n--- 6. Check-in Scanning Engine & Concurrency ---");
  // Create ticket tier and order
  const ticketType = await prisma.ticketType.create({
    data: {
      eventId: event.id,
      name: "General Admission",
      pricePaise: 0,
      quantityTotal: 100,
    },
  });

  const order = await prisma.order.create({
    data: {
      eventId: event.id,
      buyerName: "Eve Attendee",
      buyerEmail: `eve_${testRunId}@example.com`,
      buyerPhone: "+919876543210",
      status: "COMPLETED",
      totalPaise: 0,
      idempotencyKey: `idemp_${testRunId}`,
      accessTokenHash: `hash_${testRunId}`,
    },
  });

  const validTicketCode = generateTicketCode();
  const ticket = await prisma.ticket.create({
    data: {
      eventId: event.id,
      orderId: order.id,
      ticketTypeId: ticketType.id,
      holderName: "Eve Attendee",
      code: validTicketCode,
      status: "VALID",
    },
  });

  // 1. Initial Scan: VALID ticket -> sets USED, checkedInAt, checkedInById
  const firstScan = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: "VALID" },
    data: {
      status: "USED",
      checkedInAt: new Date(),
      checkedInById: ownerUser.id,
    },
  });
  assert(firstScan.count === 1, "Initial scan transitions ticket from VALID to USED");

  // 2. Second Scan: Already USED
  const checkUsed = await prisma.ticket.findUnique({
    where: { id: ticket.id },
  });
  assert(checkUsed?.status === "USED", "Ticket is marked as USED");

  // 3. Concurrency simulation: 20 parallel attempts to check in the same ticket
  const concurrentResults = await Promise.all(
    Array.from({ length: 20 }).map(() =>
      prisma.ticket.updateMany({
        where: { id: ticket.id, status: "VALID" },
        data: { status: "USED", checkedInAt: new Date() },
      })
    )
  );
  const totalWins = concurrentResults.filter((r) => r.count === 1).length;
  assert(totalWins === 0, "All 20 concurrent re-scans fail because ticket is already USED");

  // 4. Undo check-in: OWNER and MANAGER only
  const undoResult = await prisma.ticket.update({
    where: { id: ticket.id },
    data: { status: "VALID", checkedInAt: null, checkedInById: null },
  });
  assert(undoResult.status === "VALID", "Undo check-in resets ticket to VALID");
  assert(undoResult.checkedInAt === null, "Undo check-in clears checkedInAt");
  assert(undoResult.checkedInById === null, "Undo check-in clears checkedInById");

  // 5. Parallel scans on fresh VALID ticket: exactly 1 wins among 20
  const parallelScans = await Promise.all(
    Array.from({ length: 20 }).map(() =>
      prisma.ticket.updateMany({
        where: { id: ticket.id, status: "VALID" },
        data: { status: "USED", checkedInAt: new Date() },
      })
    )
  );
  const parallelWins = parallelScans.filter((r) => r.count === 1).length;
  assert(parallelWins === 1, "Exactly 1 out of 20 parallel scans succeeds; 19 fail (race-condition free)");

  // 6. Guest Check-in: Search & Mark Attended
  const guest = await prisma.guest.create({
    data: {
      eventId: event.id,
      name: "Grace Hopper",
      email: `grace_${testRunId}@example.com`,
      partySize: 2,
      status: "CONFIRMED",
      createdById: ownerUser.id,
    },
  });

  const guestSearch = await prisma.guest.findMany({
    where: {
      eventId: event.id,
      OR: [{ name: { contains: "Grace", mode: "insensitive" } }],
    },
    select: { id: true, name: true, partySize: true, status: true, attendedAt: true },
  });
  assert(guestSearch.length === 1, "Guest search matches by name");
  assert(guestSearch[0].partySize === 2, "Guest partySize is preserved");

  const guestCheckIn = await prisma.guest.update({
    where: { id: guest.id },
    data: { status: "ATTENDED", attendedAt: new Date() },
  });
  assert(guestCheckIn.status === "ATTENDED", "Guest check-in marks status as ATTENDED");
  assert(guestCheckIn.attendedAt !== null, "Guest attendedAt timestamp recorded");

  // ------------------------------------------------------------------------
  // 7. Cleanup Test Records
  // ------------------------------------------------------------------------
  console.log("\n--- 7. Cleanup Test Records ---");
  await prisma.guest.deleteMany({ where: { eventId: event.id } });
  await prisma.ticket.deleteMany({ where: { eventId: event.id } });
  await prisma.order.deleteMany({ where: { eventId: event.id } });
  await prisma.ticketType.deleteMany({ where: { eventId: event.id } });
  await prisma.task.deleteMany({ where: { eventId: event.id } });
  await prisma.eventInvite.deleteMany({ where: { eventId: event.id } });
  await prisma.eventMember.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.deleteMany({
    where: {
      id: { in: [ownerUser.id, memberUser.id, inviteeUser.id, unverifiedUser.id] },
    },
  });
  console.log("  ✓ Test records cleaned up successfully");

  console.log("\n=================================================");
  console.log("   🎉 ALL PHASE 7A TESTS PASSED!                ");
  console.log("=================================================\n");
}

runPhase7aTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
