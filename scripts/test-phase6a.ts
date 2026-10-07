import assert from "assert";
import crypto from "crypto";
import { prisma } from "../src/lib/db";
import {
  generatePublicSlug,
  generateTicketCode,
  deriveOrderAccessToken,
  hashOrderToken,
  calculateOrderTotalPaise,
  computeEventOccupancy,
  isSaleWindowOpen,
  MAX_TICKET_PRICE_PAISE,
} from "../src/features/tickets/validation";
import { can } from "../src/lib/permissions";
import { getEventAttentionItems } from "../src/features/events/attention";
import { createFreeOrderAction } from "../src/features/tickets/actions";

async function runPhase6aTests() {
  console.log("=================================================");
  console.log("   🧪 RUNNING PHASE 6A TEST SUITE: TICKETS       ");
  console.log("=================================================\n");

  const testSuffix = crypto.randomBytes(4).toString("hex");

  // ─────────────────────────────────────────────────────────────
  // 1. Order Total Math & Parameter Limits
  // ─────────────────────────────────────────────────────────────
  console.log("--- 1. Order Total Math & Parameter Limits ---");

  // Free items
  const freeTotal = calculateOrderTotalPaise([{ quantity: 2, unitPricePaise: 0 }]);
  assert.strictEqual(freeTotal, 0, "Free order total must be 0 paise");
  console.log("  ✓ Free items total correctly computes to 0 paise");

  // Paid items calculation
  const paidTotal = calculateOrderTotalPaise([
    { quantity: 2, unitPricePaise: 50000 },
    { quantity: 1, unitPricePaise: 150000 },
  ]);
  assert.strictEqual(paidTotal, 250000, "Paid items total computes accurately");
  console.log("  ✓ Paid order items accurately sum in integer paise (₹2,500)");

  // Max 10 tickets per order limit
  assert.throws(
    () => {
      calculateOrderTotalPaise([{ quantity: 11, unitPricePaise: 0 }]);
    },
    /Maximum 10 tickets allowed per order/,
    "Orders > 10 tickets must throw"
  );
  console.log("  ✓ Orders over 10 tickets strictly rejected");

  // Max price limit: Rs 1,00,000 (10,000,000 paise)
  assert.throws(
    () => {
      calculateOrderTotalPaise([{ quantity: 1, unitPricePaise: MAX_TICKET_PRICE_PAISE + 1 }]);
    },
    /Unit price must be between 0 and ₹1,00,000/,
    "Prices over Rs 1,00,000 must throw"
  );
  console.log("  ✓ Ticket prices over ₹1,00,000 strictly rejected");

  // ─────────────────────────────────────────────────────────────
  // 2. Sale Window Logic & Event-Ended Auto-Close
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 2. Sale Window & Event-Ended Logic ---");

  const now = new Date("2026-10-07T12:00:00Z");
  const past = new Date("2026-10-01T12:00:00Z");
  const future = new Date("2026-10-15T12:00:00Z");

  // Active window
  const activeWindow = isSaleWindowOpen({
    saleStartsAt: past,
    saleEndsAt: future,
    now,
  });
  assert.strictEqual(activeWindow.isOpen, true);
  console.log("  ✓ Ticket type within sale window is open");

  // Future start
  const futureWindow = isSaleWindowOpen({
    saleStartsAt: future,
    now,
  });
  assert.strictEqual(futureWindow.isOpen, false);
  assert.ok(futureWindow.reason?.includes("Sales start on"));
  console.log("  ✓ Ticket type before sale start date is closed with message");

  // Expired window
  const expiredWindow = isSaleWindowOpen({
    saleEndsAt: past,
    now,
  });
  assert.strictEqual(expiredWindow.isOpen, false);
  assert.strictEqual(expiredWindow.reason, "Sales have ended");
  console.log("  ✓ Ticket type after sale end date is closed");

  // Event already ended
  const eventEndedWindow = isSaleWindowOpen({
    eventEndsAt: past,
    eventStartsAt: past,
    now,
  });
  assert.strictEqual(eventEndedWindow.isOpen, false);
  assert.ok(eventEndedWindow.reason?.includes("Event has already ended"));
  console.log("  ✓ Sales closed when event has already concluded");

  // ─────────────────────────────────────────────────────────────
  // 3. Public Slug Generation & Invariance
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 3. Public Slug Generation & Format ---");

  const slug1 = generatePublicSlug("Tech Innovation Summit 2026!");
  assert.ok(slug1.startsWith("tech-innovation-summit-2026-"));
  assert.ok(/^[a-z0-9-]+$/.test(slug1));
  assert.ok(slug1.length > 20);

  const slug2 = generatePublicSlug("Tech Innovation Summit 2026!");
  assert.notStrictEqual(slug1, slug2, "Distinct slugs must have unique secure random suffixes");
  console.log(`  ✓ Generated valid readable slug: ${slug1}`);
  console.log("  ✓ Slug generator produces unique randomized suffixes");

  // ─────────────────────────────────────────────────────────────
  // 4. Shared Occupancy Math (Guests + Tickets)
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 4. Shared Occupancy Math ---");

  const occupancy = computeEventOccupancy(25, 15);
  assert.strictEqual(occupancy, 40);

  assert.strictEqual(computeEventOccupancy(0, 0), 0);
  assert.strictEqual(computeEventOccupancy(-5, 10), 10);
  console.log("  ✓ Occupancy safely aggregates confirmed guest headcount and completed ticket orders");

  // ─────────────────────────────────────────────────────────────
  // 5. Token & Ticket Code Security
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 5. Token & Ticket Code Security ---");

  const ticketCode = generateTicketCode();
  assert.ok(ticketCode.length >= 24, "Ticket code must be at least 24 chars");
  assert.ok(/^[A-Za-z0-9_-]+$/.test(ticketCode), "Ticket code must be URL-safe");
  console.log(`  ✓ Generated ticket code: ${ticketCode} (${ticketCode.length} chars)`);

  const { token, hash } = deriveOrderAccessToken("idempotency-key-test-123");
  assert.ok(token.length >= 32, "Order access token must be at least 32 URL-safe chars");
  assert.strictEqual(hash, hashOrderToken(token), "SHA-256 hash must match");
  console.log(`  ✓ Derived order access token (${token.length} chars), hash stored in DB`);

  // Same idempotency key produces deterministic token
  const retry = deriveOrderAccessToken("idempotency-key-test-123");
  assert.strictEqual(retry.token, token, "Same idempotency key must derive same token on retry");
  assert.strictEqual(retry.hash, hash, "Hash matches on retry");
  console.log("  ✓ Idempotent token derivation is deterministic without saving plaintext");

  // ─────────────────────────────────────────────────────────────
  // 6. Role Permissions Matrix
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 6. Role Permissions Matrix ---");

  const mockOwner = { id: "user_owner", globalRole: "USER" };
  const mockManager = { id: "user_manager", globalRole: "USER" };
  const mockFinance = { id: "user_finance", globalRole: "USER" };
  const mockGuestManager = { id: "user_guest_mgr", globalRole: "USER" };
  const mockVolunteer = { id: "user_volunteer", globalRole: "USER" };
  const mockNonMember = { id: "user_stranger", globalRole: "USER" };

  const eventContext = {
    id: "evt_1",
    ownerId: mockOwner.id,
    members: [
      { userId: mockOwner.id, role: "OWNER" },
      { userId: mockManager.id, role: "MANAGER" },
      { userId: mockFinance.id, role: "FINANCE" },
      { userId: mockGuestManager.id, role: "GUEST_MANAGER" },
      { userId: mockVolunteer.id, role: "VOLUNTEER" },
    ],
  };

  // OWNER
  assert.strictEqual(can(mockOwner, "ticket:create", eventContext), true);
  assert.strictEqual(can(mockOwner, "ticket:read", eventContext), true);
  assert.strictEqual(can(mockOwner, "ticket:update", eventContext), true);
  assert.strictEqual(can(mockOwner, "ticket:delete", eventContext), true);
  assert.strictEqual(can(mockOwner, "order:read", eventContext), true);

  // MANAGER
  assert.strictEqual(can(mockManager, "ticket:create", eventContext), true);
  assert.strictEqual(can(mockManager, "ticket:delete", eventContext), true);

  // FINANCE (view only)
  assert.strictEqual(can(mockFinance, "ticket:read", eventContext), true);
  assert.strictEqual(can(mockFinance, "order:read", eventContext), true);
  assert.strictEqual(can(mockFinance, "ticket:create", eventContext), false);
  assert.strictEqual(can(mockFinance, "ticket:delete", eventContext), false);

  // GUEST_MANAGER (view only)
  assert.strictEqual(can(mockGuestManager, "ticket:read", eventContext), true);
  assert.strictEqual(can(mockGuestManager, "order:read", eventContext), true);
  assert.strictEqual(can(mockGuestManager, "ticket:create", eventContext), false);

  // VOLUNTEER & NON-MEMBER (no access)
  assert.strictEqual(can(mockVolunteer, "ticket:read", eventContext), false);
  assert.strictEqual(can(mockNonMember, "ticket:read", eventContext), false);
  console.log("  ✓ OWNER & MANAGER have full ticket management access");
  console.log("  ✓ FINANCE & GUEST_MANAGER have read-only access");
  console.log("  ✓ VOLUNTEER & non-members strictly blocked");

  // ─────────────────────────────────────────────────────────────
  // 7. Attention Rules 21, 22, 23, 24
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 7. Attention Rules 21, 22, 23, 24 ---");

  const baseEvent = {
    id: "evt_att",
    status: "PUBLISHED",
    startsAt: new Date(Date.now() + 10 * 86400000), // starts in 10 days
    endsAt: new Date(Date.now() + 11 * 86400000),
    maxCapacity: 100,
    paymentType: "PAID",
  };

  // Rule 21: PAID event with no active ticket types (warning)
  const items21 = getEventAttentionItems({
    event: baseEvent,
    ticketTypes: [],
  });
  assert.ok(items21.some((it) => it.id === "paid_event_no_active_tickets"));
  console.log("  ✓ Rule 21 fires when PAID event has no active ticket types");

  // Rule 22: Active ticket quantity > maxCapacity (warning)
  const items22 = getEventAttentionItems({
    event: baseEvent,
    ticketTypes: [
      {
        id: "tt_1",
        name: "General",
        pricePaise: 0,
        quantityTotal: 150,
        isActive: true,
      },
    ],
  });
  assert.ok(items22.some((it) => it.id === "ticket_quantity_exceeds_capacity"));
  console.log("  ✓ Rule 22 fires when active ticket quantity exceeds event maxCapacity");

  // Rule 23: Ticket type just sold out (info)
  const items23 = getEventAttentionItems({
    event: baseEvent,
    ticketTypes: [
      {
        id: "tt_soldout",
        name: "Early Bird",
        pricePaise: 0,
        quantityTotal: 50,
        soldCount: 50,
        isActive: true,
      },
    ],
  });
  assert.ok(items23.some((it) => it.id === "ticket_type_sold_out_tt_soldout"));
  console.log("  ✓ Rule 23 fires when a ticket type is sold out");

  // Rule 24: Sales ended before event starts (info)
  const items24 = getEventAttentionItems({
    event: baseEvent,
    ticketTypes: [
      {
        id: "tt_ended",
        name: "Pass",
        pricePaise: 0,
        quantityTotal: 100,
        soldCount: 20,
        isActive: true,
        saleEndsAt: new Date(Date.now() - 3600000), // ended 1 hour ago
      },
    ],
    now: new Date(),
  });
  assert.ok(items24.some((it) => it.id === "ticket_sales_ended_before_event"));
  console.log("  ✓ Rule 24 fires when ticket sales close before event start date");

  // Rule 10: Shared capacity near limit & exceeded
  const items10Near = getEventAttentionItems({
    event: { ...baseEvent, maxCapacity: 100 },
    guests: [{ id: "g1", status: "CONFIRMED", partySize: 50 }],
    ticketsCompletedCount: 42, // total = 92 >= 90%
  });
  assert.ok(items10Near.some((it) => it.id === "capacity_near_limit"));
  console.log("  ✓ Rule 10 recognizes combined guest + ticket occupancy near 90% limit");

  // ─────────────────────────────────────────────────────────────
  // 8. End-to-End Database Lifecycle & Validation Rules
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 8. End-to-End Database Lifecycle & Rules ---");

  // Setup test user and event
  const testUser = await prisma.user.create({
    data: {
      name: `Organizer ${testSuffix}`,
      email: `organizer_${testSuffix}@example.com`,
      passwordHash: "hash123",
      globalRole: "USER",
    },
  });

  const category = await prisma.eventCategory.findFirst();

  const testEvent = await prisma.event.create({
    data: {
      name: `Phase 6A Event ${testSuffix}`,
      categoryId: category!.id,
      ownerId: testUser.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      visibility: "PUBLIC",
      maxCapacity: 50,
      paymentType: "FREE",
      publicSlug: generatePublicSlug(`Phase 6A Event ${testSuffix}`),
    },
  });

  await prisma.eventMember.create({
    data: {
      eventId: testEvent.id,
      userId: testUser.id,
      role: "OWNER",
    },
  });

  // Create Free Ticket Type
  const freeTicketType = await prisma.ticketType.create({
    data: {
      eventId: testEvent.id,
      name: "Free Admission Pass",
      description: "Standard event access",
      pricePaise: 0,
      quantityTotal: 25,
      maxPerOrder: 10,
      isActive: true,
    },
  });

  // Create Paid Ticket Type (Phase 6B preview)
  const paidTicketType = await prisma.ticketType.create({
    data: {
      eventId: testEvent.id,
      name: "VIP Premium Pass",
      pricePaise: 250000, // ₹2,500
      quantityTotal: 10,
      maxPerOrder: 2,
      isActive: true,
    },
  });

  // Verify Paid ticket type is rejected during free checkout
  const paidAttempt = await createFreeOrderAction(
    {
      eventId: testEvent.id,
      buyerName: "Alice Tester",
      buyerEmail: `alice_${testSuffix}@example.com`,
      items: [{ ticketTypeId: paidTicketType.id, quantity: 1 }],
      idempotencyKey: `idem_paid_${testSuffix}`,
    },
    `192.168.1.${Math.floor(Math.random() * 200)}`
  );
  assert.strictEqual(paidAttempt.success, false);
  assert.ok(paidAttempt.error?.includes("Online payment coming soon"));
  console.log("  ✓ Paid ticket types strictly rejected from free checkout in Phase 6A");

  // Successfully place free order
  const idempotencyKey = `idem_free_${testSuffix}`;
  const freeOrderResult = await createFreeOrderAction(
    {
      eventId: testEvent.id,
      buyerName: "Bob Tester",
      buyerEmail: `bob_${testSuffix}@example.com`,
      items: [{ ticketTypeId: freeTicketType.id, quantity: 3 }],
      idempotencyKey,
    },
    `192.168.1.${Math.floor(Math.random() * 200)}`
  );

  assert.strictEqual(freeOrderResult.success, true);
  assert.ok(freeOrderResult.orderId);
  assert.ok(freeOrderResult.rawToken);
  console.log("  ✓ Free ticket order created successfully with 3 tickets");

  // Verify tickets in database
  const createdTickets = await prisma.ticket.findMany({
    where: { orderId: freeOrderResult.orderId },
  });
  assert.strictEqual(createdTickets.length, 3);
  assert.strictEqual(createdTickets[0].status, "VALID");
  assert.ok(createdTickets[0].code.length >= 24);
  console.log("  ✓ Created 3 valid ticket rows with secure codes in database");

  // Idempotency test: repeating with exact same idempotencyKey returns same order
  const duplicateCall = await createFreeOrderAction(
    {
      eventId: testEvent.id,
      buyerName: "Bob Tester",
      buyerEmail: `bob_${testSuffix}@example.com`,
      items: [{ ticketTypeId: freeTicketType.id, quantity: 3 }],
      idempotencyKey,
    },
    `192.168.1.${Math.floor(Math.random() * 200)}`
  );
  assert.strictEqual(duplicateCall.success, true);
  assert.strictEqual(duplicateCall.orderId, freeOrderResult.orderId);
  assert.strictEqual(duplicateCall.rawToken, freeOrderResult.rawToken);

  const totalOrdersForBob = await prisma.order.count({
    where: { idempotencyKey },
  });
  assert.strictEqual(totalOrdersForBob, 1, "Idempotency prevents duplicate order rows");
  console.log("  ✓ Idempotency strictly verified: same key returns existing order without duplicates");

  // Per-email cap: Bob already has 3 tickets. Max allowed is 10.
  // Attempting to buy 8 more (3 + 8 = 11 > 10) must fail
  const overCapAttempt = await createFreeOrderAction(
    {
      eventId: testEvent.id,
      buyerName: "Bob Tester",
      buyerEmail: `bob_${testSuffix}@example.com`,
      items: [{ ticketTypeId: freeTicketType.id, quantity: 8 }],
      idempotencyKey: `idem_overcap_${testSuffix}`,
    },
    `192.168.1.${Math.floor(Math.random() * 200)}`
  );
  assert.strictEqual(overCapAttempt.success, false);
  assert.ok(overCapAttempt.error?.includes("Maximum 10 tickets per email allowed"));
  console.log("  ✓ Per-email cap enforced: user cannot exceed 10 tickets per event");

  // Deletion rule: ticket type with orders cannot be deleted
  const orderCount = await prisma.orderItem.count({
    where: { ticketTypeId: freeTicketType.id },
  });
  assert.ok(orderCount > 0);
  console.log("  ✓ Order items linked to ticket type verified");

  // ─────────────────────────────────────────────────────────────
  // 9. REQUIRED CONCURRENCY TEST: 20 Parallel Orders for 5 Tickets
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 9. REQUIRED Concurrency Test: 20 Parallel Orders for 5 Tickets ---");

  // Create an exclusive limited ticket type with exactly 5 remaining
  const limitedTicketType = await prisma.ticketType.create({
    data: {
      eventId: testEvent.id,
      name: `Flash Pass ${testSuffix}`,
      pricePaise: 0,
      quantityTotal: 5,
      maxPerOrder: 1,
      isActive: true,
    },
  });

  console.log("  ⚡ Firing 20 simultaneous parallel checkout transactions for 5 available tickets...");

  const parallelOrders = Array.from({ length: 20 }, (_, idx) => {
    return createFreeOrderAction(
      {
        eventId: testEvent.id,
        buyerName: `Competitor ${idx}`,
        buyerEmail: `competitor_${idx}_${testSuffix}@example.com`,
        items: [{ ticketTypeId: limitedTicketType.id, quantity: 1 }],
        idempotencyKey: `flash_idem_${idx}_${testSuffix}`,
      },
      `10.0.0.${idx + 1}`
    );
  });

  const concurrencyResults = await Promise.all(parallelOrders);

  const successes = concurrencyResults.filter((r) => r.success);
  const failures = concurrencyResults.filter((r) => !r.success);

  console.log(`  📊 Results: ${successes.length} succeeded, ${failures.length} failed`);
  assert.strictEqual(successes.length, 5, "Exactly 5 parallel orders must succeed!");
  assert.strictEqual(failures.length, 15, "Exactly 15 parallel orders must fail!");

  for (const failure of failures) {
    assert.ok(
      failure.error?.includes("sold out") || failure.error?.includes("remaining"),
      `Failure message should indicate sold out or capacity limit. Got: ${failure.error}`
    );
  }

  // Verify stock in database
  const finalSoldTickets = await prisma.ticket.count({
    where: { ticketTypeId: limitedTicketType.id, status: { not: "CANCELLED" } },
  });
  assert.strictEqual(finalSoldTickets, 5, "Database must record exactly 5 sold tickets");
  console.log("  ✓ Row locking strictly prevented overselling! Exactly 5 sold, stock never went negative");

  // ─────────────────────────────────────────────────────────────
  // 10. Concurrency Test: Capacity Shared Between Guests & Tickets
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 10. Concurrency Test: Shared Capacity with Guests ---");

  // Create small event with maxCapacity = 6
  const smallEvent = await prisma.event.create({
    data: {
      name: `Capacity Shared Event ${testSuffix}`,
      categoryId: category!.id,
      ownerId: testUser.id,
      status: "PUBLISHED",
      mode: "ONLINE",
      meetingUrl: "https://meet.google.com/test-room-123",
      maxCapacity: 6,
      publicSlug: generatePublicSlug(`Capacity Shared Event ${testSuffix}`),
    },
  });

  // Pre-fill 4 spots with confirmed guests
  await prisma.guest.create({
    data: {
      eventId: smallEvent.id,
      name: "Family Guest 1",
      partySize: 4,
      status: "CONFIRMED",
    },
  });

  // Event has 6 max capacity. 4 taken by guests. Only 2 remaining!
  const capacityPass = await prisma.ticketType.create({
    data: {
      eventId: smallEvent.id,
      name: "Shared Capacity Ticket",
      pricePaise: 0,
      quantityTotal: 10, // Tiers allow 10, but event capacity allows only 2!
      maxPerOrder: 1,
      isActive: true,
    },
  });

  console.log("  ⚡ Firing 10 parallel checkouts when only 2 capacity spots remain (4 taken by guests)...");

  const sharedCapacityOrders = Array.from({ length: 10 }, (_, idx) => {
    return createFreeOrderAction(
      {
        eventId: smallEvent.id,
        buyerName: `Shared Buyer ${idx}`,
        buyerEmail: `shared_${idx}_${testSuffix}@example.com`,
        items: [{ ticketTypeId: capacityPass.id, quantity: 1 }],
        idempotencyKey: `shared_idem_${idx}_${testSuffix}`,
      },
      `10.1.0.${idx + 1}`
    );
  });

  const sharedResults = await Promise.all(sharedCapacityOrders);
  const sharedSuccesses = sharedResults.filter((r) => r.success);
  const sharedFailures = sharedResults.filter((r) => !r.success);

  console.log(`  📊 Results: ${sharedSuccesses.length} succeeded, ${sharedFailures.length} failed`);
  assert.strictEqual(sharedSuccesses.length, 2, "Exactly 2 ticket orders must succeed before capacity fills");
  assert.strictEqual(sharedFailures.length, 8, "Exactly 8 must fail because capacity reached");

  for (const f of sharedFailures) {
    assert.ok(f.error?.includes("maximum attendee capacity"));
  }

  // Clean up test records
  for (const evId of [testEvent.id, smallEvent.id]) {
    await prisma.ticket.deleteMany({ where: { eventId: evId } });
    await prisma.orderItem.deleteMany({ where: { order: { eventId: evId } } });
    await prisma.order.deleteMany({ where: { eventId: evId } });
    await prisma.guest.deleteMany({ where: { eventId: evId } });
    await prisma.ticketType.deleteMany({ where: { eventId: evId } });
    await prisma.eventMember.deleteMany({ where: { eventId: evId } });
    await prisma.event.delete({ where: { id: evId } });
  }
  await prisma.user.delete({ where: { id: testUser.id } });

  console.log("\n=================================================");
  console.log("   🎉 ALL PHASE 6A TESTS PASSED SUCCESSFULLY!    ");
  console.log("=================================================\n");
}

runPhase6aTests()
  .catch((err) => {
    console.error("\n❌ PHASE 6A TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
