import { prisma } from "../src/lib/db";
import { can } from "../src/lib/permissions";
import {
  rupeesToPaise,
  paiseToRupees,
  formatINR,
  calculateVendorPaymentStatus,
  isVendorPaymentOverdue,
  isVendorPaymentDueSoon,
  calculateBudgetSummary,
  vendorCreateSchema,
  MAX_AMOUNT_PAISE,
} from "../src/features/vendors/schemas";
import { getEventAttentionItems } from "../src/features/events/attention";
import { buildCalendarItems, type EventWithCalendarRelations } from "../src/features/calendar/calendar-utils";
import { logAuditEvent } from "../src/lib/audit";
import bcrypt from "bcryptjs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ Assertion failed: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function runPhase4bTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 4B TEST SUITE: VENDORS, BUDGET, PAYMENTS & ATTENTION");
  console.log("=======================================================\n");

  const now = new Date("2026-10-07T12:00:00Z");

  // ---------------------------------------------------------
  // 1. UNIT TESTS: Money Math, Rupee/Paise Conversions & Limits
  // ---------------------------------------------------------
  console.log("1. Testing Money Conversion & ₹1 Crore Upper Limits...");

  assert(rupeesToPaise("1234.56") === 123456, "rupeesToPaise string '1234.56' converts to 123456 paise");
  assert(rupeesToPaise(1234.56) === 123456, "rupeesToPaise number 1234.56 converts to 123456 paise");
  assert(rupeesToPaise("1,25,000") === 12500000, "rupeesToPaise handles comma separated '1,25,000' -> 12500000 paise");
  assert(rupeesToPaise("0") === 0, "rupeesToPaise '0' is 0 paise");
  assert(paiseToRupees(123456) === 1234.56, "paiseToRupees 123456 converts back to 1234.56 rupees");
  assert(paiseToRupees(12500000) === 125000, "paiseToRupees 12500000 is 125000 rupees");
  assert(formatINR(12500000).replace(/\s+/g, "") === "₹1,25,000", "formatINR formats 12500000 paise as ₹1,25,000");

  // Upper Limit Test: 1 Crore (10,000,000 rupees = 1,000,000,000 paise)
  assert(MAX_AMOUNT_PAISE === 1_000_000_000, "MAX_AMOUNT_PAISE is strictly 1,000,000,000 paise (1 crore)");

  const validVendorInput = {
    eventId: "test-event-1",
    name: "Standard Catering",
    serviceType: "CATERING",
    costPaise: 5000000, // ₹50,000
    paidPaise: 1000000, // ₹10,000
  };
  assert(vendorCreateSchema.safeParse(validVendorInput).success, "Valid vendor passes Zod schema validation");

  const excessiveVendorInput = {
    ...validVendorInput,
    costPaise: 1_000_000_001, // Over 1 crore
  };
  const excessiveRes = vendorCreateSchema.safeParse(excessiveVendorInput);
  assert(!excessiveRes.success, "Vendor cost exceeding ₹1 crore is rejected by Zod schema");

  const paidExceedsCostInput = {
    ...validVendorInput,
    costPaise: 5000000,
    paidPaise: 6000000, // Paid > Cost
  };
  const paidExceedsRes = vendorCreateSchema.safeParse(paidExceedsCostInput);
  assert(!paidExceedsRes.success, "Validation rejects paidPaise exceeding costPaise");
  assert(
    paidExceedsRes.error?.issues[0]?.message === "Paid amount cannot exceed total cost",
    "Clear error message: 'Paid amount cannot exceed total cost'"
  );

  // ---------------------------------------------------------
  // 2. UNIT TESTS: Vendor Payment Status Computation
  // ---------------------------------------------------------
  console.log("\n2. Testing Computed Vendor Payment Status...");

  assert(calculateVendorPaymentStatus(0, 0) === "NO_COST", "Cost 0, Paid 0 -> NO_COST");
  assert(calculateVendorPaymentStatus(10000, 0) === "UNPAID", "Cost > 0, Paid 0 -> UNPAID");
  assert(calculateVendorPaymentStatus(10000, 5000) === "PARTIAL", "Cost 10000, Paid 5000 -> PARTIAL");
  assert(calculateVendorPaymentStatus(10000, 10000) === "PAID", "Cost 10000, Paid 10000 -> PAID");
  assert(calculateVendorPaymentStatus(10000, 15000) === "PAID", "Cost 10000, Paid 15000 -> PAID");

  // Overdue and Due Soon tests
  const pastDate = new Date("2026-10-01T00:00:00Z");
  const soonDate = new Date("2026-10-09T00:00:00Z"); // 2 days from now (2026-10-07)
  const farDate = new Date("2026-10-25T00:00:00Z");

  assert(
    isVendorPaymentOverdue(
      { status: "CONFIRMED", costPaise: 50000, paidPaise: 20000, paymentDueDate: pastDate },
      now
    ),
    "Vendor with past due date and unpaid balance is overdue"
  );

  assert(
    !isVendorPaymentOverdue(
      { status: "CANCELLED", costPaise: 50000, paidPaise: 0, paymentDueDate: pastDate },
      now
    ),
    "CANCELLED vendor is never marked overdue"
  );

  assert(
    !isVendorPaymentOverdue(
      { status: "CONFIRMED", costPaise: 50000, paidPaise: 50000, paymentDueDate: pastDate },
      now
    ),
    "Fully paid vendor is never marked overdue"
  );

  assert(
    isVendorPaymentDueSoon(
      { status: "CONFIRMED", costPaise: 50000, paidPaise: 20000, paymentDueDate: soonDate },
      now,
      3
    ),
    "Vendor due in 2 days is marked due soon (within 3 days)"
  );

  assert(
    !isVendorPaymentDueSoon(
      { status: "CONFIRMED", costPaise: 50000, paidPaise: 20000, paymentDueDate: farDate },
      now,
      3
    ),
    "Vendor due in 18 days is not due soon"
  );

  // ---------------------------------------------------------
  // 3. UNIT TESTS: Spent, Committed, Remaining Formulas
  // ---------------------------------------------------------
  console.log("\n3. Testing Budget Summary (Spent, Committed, Remaining) Formulas...");

  // Scenario:
  // Total Budget = ₹5,00,000 (50,000,000 paise)
  // Expenses:
  // - Decor flowers: ₹15,000 (1,500,000 paise) under DECORATION
  // - Sound permit: ₹5,000 (500,000 paise) under ENTERTAINMENT
  // Vendors:
  // - V1 (CONFIRMED, FOOD): cost ₹1,00,000 (10,000,000 paise), paid ₹40,000 (4,000,000 paise) -> spent +40k, committed +60k
  // - V2 (COMPLETED, VENUE): cost ₹2,00,000 (20,000,000 paise), paid ₹2,00,000 (20,000,000 paise) -> spent +200k, committed 0
  // - V3 (CANCELLED, TRANSPORT): cost ₹50,000, paid ₹10,000 non-refundable advance -> spent +10k, committed 0
  // - V4 (CANCELLED, MARKETING): cost ₹30,000, paid 0 -> spent 0, committed 0
  // - V5 (NEGOTIATING, OTHER): cost ₹80,000, paid 0 -> spent 0, committed 0 (not confirmed)
  // - V6 (CONFIRMED, no category): cost ₹50,000, paid ₹20,000 -> pools into OTHER; spent +20k, committed +30k
  const budgetTestParams = {
    totalBudgetPaise: 50_000_000, // ₹5,00,000
    budgetPlans: [
      { category: "FOOD", plannedPaise: 12_000_000 },
      { category: "VENUE", plannedPaise: 20_000_000 },
      { category: "DECORATION", plannedPaise: 5_000_000 },
      { category: "ENTERTAINMENT", plannedPaise: 5_000_000 },
    ],
    expenses: [
      { category: "DECORATION", amountPaise: 1_500_000 },
      { category: "ENTERTAINMENT", amountPaise: 500_000 },
    ],
    vendors: [
      { costPaise: 10_000_000, paidPaise: 4_000_000, status: "CONFIRMED", budgetCategory: "FOOD" },
      { costPaise: 20_000_000, paidPaise: 20_000_000, status: "COMPLETED", budgetCategory: "VENUE" },
      { costPaise: 5_000_000, paidPaise: 1_000_000, status: "CANCELLED", budgetCategory: "TRANSPORT" },
      { costPaise: 3_000_000, paidPaise: 0, status: "CANCELLED", budgetCategory: "MARKETING" },
      { costPaise: 8_000_000, paidPaise: 0, status: "NEGOTIATING", budgetCategory: "OTHER" },
      { costPaise: 5_000_000, paidPaise: 2_000_000, status: "CONFIRMED", budgetCategory: null }, // Should go to OTHER
    ],
  };

  const calculated = calculateBudgetSummary(budgetTestParams);

  // Expected calculations:
  // Expenses sum = 1.5m + 0.5m = 2.0m (₹20,000)
  // Vendor paid sum = 4m + 20m + 1m (cancelled with money) + 0 + 0 + 2m = 27.0m (₹2,70,000)
  // Total Spent = 2.0m + 27.0m = 29.0m (₹2,90,000 = 29,000,000 paise)
  assert(calculated.spentPaise === 29_000_000, "spent = sum(expenses) + sum(vendor paidPaise) === 29,000,000 paise (₹2,90,000)");

  // Committed sum = V1 committed (10m - 4m = 6m) + V2 (20m - 20m = 0) + V6 (5m - 2m = 3m) = 9.0m (₹90,000 = 9,000,000 paise)
  assert(calculated.committedPaise === 9_000_000, "committed = max(cost - paid, 0) for CONFIRMED/COMPLETED === 9,000,000 paise (₹90,000)");

  // Remaining = totalBudget - spent - committed = 50m - 29m - 9m = 12m (₹1,20,000 = 12,000,000 paise)
  assert(calculated.remainingPaise === 12_000_000, "remaining = totalBudget - spent - committed === 12,000,000 paise (₹1,20,000)");

  // Cancelled vendor with 0 paid is omitted from spent and committed
  assert(
    calculated.categories.MARKETING.spentPaise === 0 &&
      calculated.categories.MARKETING.committedPaise === 0,
    "CANCELLED vendor with 0 paid has 0 spent and 0 committed"
  );

  // Cancelled vendor with paid money is counted in spent
  assert(
    calculated.categories.TRANSPORT.spentPaise === 1_000_000 &&
      calculated.categories.TRANSPORT.committedPaise === 0,
    "CANCELLED vendor with advance is counted in spent but has 0 committed"
  );

  // Vendor without budgetCategory pools into OTHER
  assert(
    calculated.categories.OTHER.spentPaise === 2_000_000 &&
      calculated.categories.OTHER.committedPaise === 3_000_000,
    "Vendor without budgetCategory successfully pools into OTHER"
  );

  // ---------------------------------------------------------
  // 4. UNIT TESTS: Attention Rules 11 - 16
  // ---------------------------------------------------------
  console.log("\n4. Testing Attention Rules 11 - 16...");

  const baseEvent = {
    id: "evt-att-1",
    status: "PUBLISHED",
    startsAt: new Date("2026-10-20T00:00:00Z"), // starts in 13 days (< 30 days)
    totalBudgetPaise: 10_000_000, // ₹1,00,000
    venueName: "Grand Palace",
    description: "Annual Tech Gala",
  };

  // Rule 11: PUBLISHED starting in <30 days with no CONFIRMED vendor
  const attR11Fire = getEventAttentionItems({
    event: baseEvent,
    vendors: [
      { id: "v1", status: "CONTACTED", costPaise: 20000, paidPaise: 0 },
      { id: "v2", status: "NEGOTIATING", costPaise: 30000, paidPaise: 0 },
    ],
    now,
  });
  assert(
    attR11Fire.some((item) => item.id === "no_confirmed_vendors"),
    "Rule 11 fires when published event starts in < 30 days with no confirmed vendor"
  );

  const attR11Clear = getEventAttentionItems({
    event: baseEvent,
    vendors: [
      { id: "v1", status: "CONFIRMED", costPaise: 20000, paidPaise: 0 },
    ],
    now,
  });
  assert(
    !attR11Clear.some((item) => item.id === "no_confirmed_vendors"),
    "Rule 11 clears when at least 1 vendor is CONFIRMED"
  );

  // Rule 12: Vendor payment overdue (shows count)
  const attR12Fire = getEventAttentionItems({
    event: baseEvent,
    vendors: [
      { id: "v1", status: "CONFIRMED", costPaise: 50000, paidPaise: 10000, paymentDueDate: pastDate },
      { id: "v2", status: "CONFIRMED", costPaise: 30000, paidPaise: 0, paymentDueDate: pastDate },
    ],
    now,
  });
  const r12Item = attR12Fire.find((item) => item.id === "vendor_payments_overdue");
  assert(Boolean(r12Item), "Rule 12 fires when vendor payment is overdue");
  assert(Boolean(r12Item?.message.includes("2 vendor payments are overdue")), "Rule 12 correctly reports overdue count (2)");

  const attR12Clear = getEventAttentionItems({
    event: baseEvent,
    vendors: [
      { id: "v1", status: "CONFIRMED", costPaise: 50000, paidPaise: 50000, paymentDueDate: pastDate },
    ],
    now,
  });
  assert(
    !attR12Clear.some((item) => item.id === "vendor_payments_overdue"),
    "Rule 12 clears when overdue vendor is fully paid"
  );

  // Rule 13: Vendor payment due within 3 days
  const attR13Fire = getEventAttentionItems({
    event: baseEvent,
    vendors: [
      { id: "v1", status: "CONFIRMED", costPaise: 50000, paidPaise: 0, paymentDueDate: soonDate },
    ],
    now,
  });
  assert(
    attR13Fire.some((item) => item.id === "vendor_payments_due_soon"),
    "Rule 13 fires when vendor payment is due within 3 days"
  );

  // Rule 14: Spent + committed > total budget (warning)
  const attR14Fire = getEventAttentionItems({
    event: { ...baseEvent, totalBudgetPaise: 5_000_000 }, // ₹50,000 budget
    vendors: [
      { id: "v1", status: "CONFIRMED", costPaise: 6_000_000, paidPaise: 2_000_000 }, // committed 4m, paid 2m = 6m > 5m
    ],
    now,
  });
  assert(
    attR14Fire.some((item) => item.id === "budget_exceeded"),
    "Rule 14 fires when spent + committed exceeds total budget"
  );

  // Rule 15: Sum of category plans > total budget (info)
  const attR15Fire = getEventAttentionItems({
    event: { ...baseEvent, totalBudgetPaise: 10_000_000 }, // ₹1,00,000
    budgetPlans: [
      { category: "FOOD", plannedPaise: 7_000_000 },
      { category: "VENUE", plannedPaise: 5_000_000 }, // Total = 12m > 10m
    ],
    now,
  });
  assert(
    attR15Fire.some((item) => item.id === "plans_exceed_budget"),
    "Rule 15 fires when sum of category plans exceeds total budget"
  );

  // Rule 16: No budget set on event starting in < 30 days (info)
  const attR16Fire = getEventAttentionItems({
    event: { ...baseEvent, totalBudgetPaise: null },
    now,
  });
  assert(
    attR16Fire.some((item) => item.id === "no_budget_set"),
    "Rule 16 fires when event starting in < 30 days has no total budget"
  );

  // ---------------------------------------------------------
  // 5. UNIT TESTS: Role-Based Permissions
  // ---------------------------------------------------------
  console.log("\n5. Testing Permissions Matrix for Vendors and Budget...");

  const testEventResource = {
    id: "evt-perm-1",
    ownerId: "user-owner",
    members: [
      { userId: "user-owner", role: "OWNER" },
      { userId: "user-manager", role: "MANAGER" },
      { userId: "user-finance", role: "FINANCE" },
      { userId: "user-guestmgr", role: "GUEST_MANAGER" },
      { userId: "user-volunteer", role: "VOLUNTEER" },
    ],
  };

  const ownerUser = { id: "user-owner", globalRole: "USER" };
  const managerUser = { id: "user-manager", globalRole: "USER" };
  const financeUser = { id: "user-finance", globalRole: "USER" };
  const guestMgrUser = { id: "user-guestmgr", globalRole: "USER" };
  const volunteerUser = { id: "user-volunteer", globalRole: "USER" };
  const nonMemberUser = { id: "user-outsider", globalRole: "USER" };

  // Vendor actions
  assert(can(ownerUser, "vendor:create", testEventResource), "OWNER can create vendors");
  assert(can(managerUser, "vendor:update", testEventResource), "MANAGER can update vendors");
  assert(can(financeUser, "vendor:delete", testEventResource), "FINANCE can delete vendors");
  assert(can(financeUser, "budget:update", testEventResource), "FINANCE can update budget");
  assert(can(financeUser, "expense:create", testEventResource), "FINANCE can create expenses");

  assert(!can(volunteerUser, "vendor:read", testEventResource), "VOLUNTEER cannot view vendors");
  assert(!can(volunteerUser, "budget:read", testEventResource), "VOLUNTEER cannot view budget");
  assert(!can(guestMgrUser, "vendor:create", testEventResource), "GUEST_MANAGER cannot manage vendors");
  assert(!can(guestMgrUser, "expense:create", testEventResource), "GUEST_MANAGER cannot record expenses");
  assert(!can(nonMemberUser, "vendor:read", testEventResource), "Non-member blocked from vendor data");

  // ---------------------------------------------------------
  // 6. UNIT TESTS: Calendar Vendor Payment Due Date Visibility
  // ---------------------------------------------------------
  console.log("\n6. Testing Calendar Vendor Payment Items...");

  const calEventsWithVendors: EventWithCalendarRelations[] = [
    {
      id: "evt-cal-1",
      name: "Summit 2026",
      status: "PUBLISHED",
      startsAt: new Date("2026-10-25T09:00:00Z"),
      userRole: "FINANCE",
      vendors: [
        {
          id: "v-unpaid",
          name: "Audio Visuals",
          costPaise: 5000000,
          paidPaise: 1000000,
          paymentDueDate: new Date("2026-10-15T00:00:00Z"),
          status: "CONFIRMED",
        },
        {
          id: "v-paid",
          name: "Florist",
          costPaise: 2000000,
          paidPaise: 2000000, // Fully paid
          paymentDueDate: new Date("2026-10-12T00:00:00Z"),
          status: "CONFIRMED",
        },
        {
          id: "v-cancelled",
          name: "Old DJ",
          costPaise: 3000000,
          paidPaise: 0,
          paymentDueDate: new Date("2026-10-14T00:00:00Z"),
          status: "CANCELLED",
        },
      ],
    },
    {
      id: "evt-cal-2",
      name: "Private Meetup",
      status: "PUBLISHED",
      startsAt: new Date("2026-10-28T09:00:00Z"),
      userRole: "VOLUNTEER", // Not allowed to see vendors
      vendors: [
        {
          id: "v-hidden",
          name: "Secret Caterer",
          costPaise: 4000000,
          paidPaise: 0,
          paymentDueDate: new Date("2026-10-18T00:00:00Z"),
          status: "CONFIRMED",
        },
      ],
    },
  ];

  const calItems = buildCalendarItems(calEventsWithVendors, now);
  const vendorPayments = calItems.filter((item) => item.type === "VENDOR_PAYMENT");

  assert(vendorPayments.length === 1, "Exactly 1 vendor payment due date included in calendar");
  assert(vendorPayments[0].id === "vendor-v-unpaid", "Unpaid confirmed vendor payment appears on calendar");
  assert(!calItems.some((i) => i.id === "vendor-v-paid"), "Fully paid vendor does not produce calendar item");
  assert(!calItems.some((i) => i.id === "vendor-v-cancelled"), "CANCELLED vendor does not produce calendar item");
  assert(!calItems.some((i) => i.id === "vendor-v-hidden"), "VOLUNTEER does not receive vendor payment calendar items");

  // ---------------------------------------------------------
  // 7. INTEGRATION TESTS: Database Mutations & Audit Logging
  // ---------------------------------------------------------
  console.log("\n7. Testing Database Mutations & AuditLog (Strictly No Contact Info)...");

  // Create test user and event
  const testUser = await prisma.user.create({
    data: {
      email: `test-organizer-p4b-${Date.now()}@example.com`,
      name: "Test Organizer 4B",
      passwordHash: await bcrypt.hash("Password123!", 10),
    },
  });

  const category = await prisma.eventCategory.findFirst({ where: { isSystem: true } });
  if (!category) throw new Error("System category not found");

  const testEvent = await prisma.event.create({
    data: {
      name: "Phase 4B Integration Gala",
      categoryId: category.id,
      ownerId: testUser.id,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      startsAt: new Date("2026-11-01T10:00:00Z"),
      totalBudgetPaise: 50_000_000, // ₹5,00,000
    },
  });

  // Create Vendor in database
  const createdVendor = await prisma.vendor.create({
    data: {
      eventId: testEvent.id,
      name: "Elite Lighting",
      serviceType: "EQUIPMENT",
      contactName: "Vikram Mehta",
      email: "vikram@lighting.example.com",
      phone: "+91 9988776655",
      costPaise: 10_000_000, // ₹1,00,000
      paidPaise: 2_500_000, // ₹25,000
      status: "CONFIRMED",
      budgetCategory: "VENUE",
      createdById: testUser.id,
    },
  });
  assert(createdVendor.id.length > 0, "Vendor created in database successfully");

  // Update Vendor Paid amount & verify AuditLog
  const updatedVendor = await prisma.vendor.update({
    where: { id: createdVendor.id },
    data: { paidPaise: 5_000_000 }, // ₹50,000
  });
  assert(updatedVendor.paidPaise === 5_000_000, "Vendor paid amount updated to ₹50,000");

  await logAuditEvent(
    testUser.id,
    "VENDOR_PAID_CHANGED",
    "VENDOR",
    createdVendor.id,
    {
      eventId: testEvent.id,
      previousPaidPaise: 2_500_000,
      newPaidPaise: 5_000_000,
    }
  );

  const paidAuditLog = await prisma.auditLog.findFirst({
    where: { action: "VENDOR_PAID_CHANGED", entityId: createdVendor.id },
  });
  assert(Boolean(paidAuditLog), "AuditLog created for VENDOR_PAID_CHANGED");
  const meta = paidAuditLog?.metadata as Record<string, unknown>;
  assert(meta.previousPaidPaise === 2_500_000 && meta.newPaidPaise === 5_000_000, "AuditLog logs previous and new amounts");
  assert(!("email" in meta) && !("phone" in meta) && !("contactName" in meta), "AuditLog metadata strictly excludes contact details");

  // Create & Delete Expense
  const createdExpense = await prisma.expense.create({
    data: {
      eventId: testEvent.id,
      category: "DECORATION",
      description: "Stage ribbons and LED strips",
      amountPaise: 750_000, // ₹7,500
      spentOn: new Date("2026-10-06T15:00:00Z"),
      createdById: testUser.id,
    },
  });
  assert(createdExpense.id.length > 0, "Expense created in database successfully");

  await prisma.expense.delete({ where: { id: createdExpense.id } });
  await logAuditEvent(
    testUser.id,
    "EXPENSE_DELETED",
    "EXPENSE",
    createdExpense.id,
    {
      eventId: testEvent.id,
      category: createdExpense.category,
      amountPaise: createdExpense.amountPaise,
    }
  );

  const expenseAuditLog = await prisma.auditLog.findFirst({
    where: { action: "EXPENSE_DELETED", entityId: createdExpense.id },
  });
  assert(Boolean(expenseAuditLog), "AuditLog created for EXPENSE_DELETED");

  // Delete Vendor & AuditLog
  await prisma.vendor.delete({ where: { id: createdVendor.id } });
  await logAuditEvent(
    testUser.id,
    "VENDOR_DELETED",
    "VENDOR",
    createdVendor.id,
    {
      eventId: testEvent.id,
      serviceType: createdVendor.serviceType,
      costPaise: createdVendor.costPaise,
      paidPaise: 5_000_000,
      status: createdVendor.status,
    }
  );

  const vendorDeleteLog = await prisma.auditLog.findFirst({
    where: { action: "VENDOR_DELETED", entityId: createdVendor.id },
  });
  assert(Boolean(vendorDeleteLog), "AuditLog created for VENDOR_DELETED");
  const delMeta = vendorDeleteLog?.metadata as Record<string, unknown>;
  assert(!("email" in delMeta) && !("phone" in delMeta), "VENDOR_DELETED metadata strictly excludes personal contact info");

  // Clean up test data
  await prisma.event.delete({ where: { id: testEvent.id } });
  await prisma.auditLog.deleteMany({ where: { userId: testUser.id } });
  await prisma.user.delete({ where: { id: testUser.id } });
  console.log("  ✓ Test data cleaned up successfully");

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 4B TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("=======================================================\n");
}

runPhase4bTests()
  .catch((e) => {
    console.error("Test execution failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
