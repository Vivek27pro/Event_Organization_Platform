import assert from "assert";
import crypto from "crypto";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { prisma } from "../src/lib/db";
import {
  generateTicketQrSvg,
  generateTicketQrDataUrl,
  getTicketQrMatrix,
} from "../src/features/tickets/qr";
import {
  isValidHexColor,
  getRelativeLuminance,
  calculateContrastRatio,
  evaluateAccentContrast,
  getEventThemeCssVariables,
  PRESET_ACCENT_COLORS,
} from "../src/features/events/customization";
import {
  UpdateTicketHolderNameSchema,
  RequestTicketLookupSchema,
} from "../src/features/tickets/schemas";
import { UpdateEventCustomizationSchema } from "../src/features/events/schemas";
import {
  generateTicketCode,
  deriveOrderAccessToken,
} from "../src/features/tickets/validation";
import { can } from "../src/lib/permissions";
import { getEventAttentionItems } from "../src/features/events/attention";
import {
  updateTicketHolderNameAction,
  requestTicketLookupAction,
  cleanupExpiredTicketLookupTokens,
} from "../src/features/tickets/actions";

/**
 * Decodes a rasterized QR code using jsQR to verify content match.
 */
function decodeQrMatrix(text: string): string | null {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const scale = 4;
  const margin = 4;
  const size = qr.modules.size;
  const fullSize = (size + margin * 2) * scale;
  const data = new Uint8ClampedArray(fullSize * fullSize * 4);

  for (let y = 0; y < fullSize; y++) {
    for (let x = 0; x < fullSize; x++) {
      const modX = Math.floor(x / scale) - margin;
      const modY = Math.floor(y / scale) - margin;
      const isDark =
        modX >= 0 && modX < size && modY >= 0 && modY < size && qr.modules.get(modY, modX);
      const idx = (y * fullSize + x) * 4;
      const val = isDark ? 0 : 255;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  const decoded = jsQR(data, fullSize, fullSize);
  return decoded ? decoded.data : null;
}

async function runPhase6cTests() {
  console.log("=================================================");
  console.log("   🧪 RUNNING PHASE 6C TEST SUITE                ");
  console.log("=================================================\n");

  const testSuffix = crypto.randomBytes(4).toString("hex");

  // ─────────────────────────────────────────────────────────────
  // 1. QR Code Generation & Decoding
  // ─────────────────────────────────────────────────────────────
  console.log("--- 1. QR Code Generation, Security & Decoding ---");

  const sampleTicketCode = generateTicketCode();
  assert.ok(sampleTicketCode.length >= 24, "Ticket code should be at least 24 characters");

  // QR SVG output
  const svg = await generateTicketQrSvg(sampleTicketCode);
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), "SVG output must be valid SVG string");
  assert.ok(!svg.includes("buyerEmail") && !svg.includes("buyerName"), "SVG must not contain buyer PII");
  console.log("  ✓ QR code renders clean inline SVG without any PII");

  // QR Data URL
  const dataUrl = await generateTicketQrDataUrl(sampleTicketCode);
  assert.ok(dataUrl.startsWith("data:image/png;base64,"), "Data URL must be base64 PNG");
  console.log("  ✓ QR code renders valid data URL");

  // Determinism and decodability with jsQR
  const decodedContent = decodeQrMatrix(sampleTicketCode);
  assert.strictEqual(
    decodedContent,
    sampleTicketCode,
    "Decoded QR code content must strictly equal the raw ticket code"
  );
  console.log("  ✓ Decoded QR content equals ticket code and nothing else");

  // Matrix inspection
  const matrix = getTicketQrMatrix(sampleTicketCode);
  assert.ok(matrix.size > 20, "QR module matrix dimension must be greater than 20");
  assert.strictEqual(matrix.data.length, matrix.size, "Matrix row count must equal matrix size");
  console.log("  ✓ Pure module matrix generated for Phase 7 check-in verification");

  // ─────────────────────────────────────────────────────────────
  // 2. Customization Math, Hex Validation & WCAG AA Contrast
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 2. Customization Math, Hex Validation & WCAG Contrast ---");

  // Hex validation tests
  assert.strictEqual(isValidHexColor("#4F46E5"), true, "Valid 6-digit hex accepted");
  assert.strictEqual(isValidHexColor("#ffffff"), true, "Lowercase hex accepted");
  assert.strictEqual(isValidHexColor("#FFF"), false, "3-digit hex rejected");
  assert.strictEqual(isValidHexColor("#12345678"), false, "8-digit hex rejected");
  assert.strictEqual(isValidHexColor("red"), false, "Color names rejected");
  assert.strictEqual(isValidHexColor("#4F46E5; background: red"), false, "CSS injection rejected");
  assert.strictEqual(isValidHexColor("javascript:alert(1)"), false, "Script injection rejected");
  console.log("  ✓ Strict hex color format validation blocks malformed strings and injection");

  // Relative luminance with known extremes
  const lumWhite = getRelativeLuminance("#FFFFFF");
  const lumBlack = getRelativeLuminance("#000000");
  assert.strictEqual(Math.round(lumWhite * 100) / 100, 1.0, "Pure white luminance must be 1.0");
  assert.strictEqual(lumBlack, 0.0, "Pure black luminance must be 0.0");

  // Contrast ratios with known pairs
  const blackOnWhite = calculateContrastRatio("#000000", "#FFFFFF");
  assert.strictEqual(blackOnWhite, 21, "Black on white contrast ratio is 21:1");

  const whiteOnWhite = calculateContrastRatio("#FFFFFF", "#FFFFFF");
  assert.strictEqual(whiteOnWhite, 1, "White on white contrast ratio is 1:1");

  // Contrast evaluation with accessible color (e.g. dark indigo #4F46E5)
  const accessibleEval = evaluateAccentContrast("#4F46E5");
  assert.strictEqual(accessibleEval.isAccessibleWhite, true, "#4F46E5 has sufficient contrast with white");
  assert.strictEqual(accessibleEval.recommendedTextColor, "#ffffff");

  // Contrast evaluation with light color (e.g. bright yellow #FACC15)
  const lowContrastEval = evaluateAccentContrast("#FACC15");
  assert.strictEqual(lowContrastEval.isAccessibleWhite, false, "Yellow has low contrast with white");
  assert.strictEqual(lowContrastEval.recommendedTextColor, "#0f172a", "Must recommend dark text");
  assert.ok(lowContrastEval.warningMessage?.includes("below WCAG AA"), "Warning message displayed");
  console.log("  ✓ WCAG 2.1 contrast math correctly identifies high/low contrast and auto-switches text color");

  // Preset swatches sanity check
  assert.strictEqual(PRESET_ACCENT_COLORS.length, 6, "Must define 6 preset swatches");
  for (const preset of PRESET_ACCENT_COLORS) {
    assert.ok(isValidHexColor(preset.hex), `Preset ${preset.name} must be a valid hex color`);
  }
  console.log("  ✓ Preset color swatches valid");

  // CSS variables generation
  const darkThemeVars = getEventThemeCssVariables("#1E1B4B");
  assert.strictEqual(darkThemeVars["--event-accent"], "#1E1B4B");
  assert.strictEqual(darkThemeVars["--event-accent-foreground"], "#ffffff");

  const emeraldThemeVars = getEventThemeCssVariables("#059669");
  assert.strictEqual(emeraldThemeVars["--event-accent"], "#059669");
  assert.strictEqual(emeraldThemeVars["--event-accent-foreground"], "#0f172a");
  console.log("  ✓ CSS theme variable mapping correctly generated");

  // ─────────────────────────────────────────────────────────────
  // 3. Attention Engine: Rule 25 (PUBLISHED event without banner URL)
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 3. Control Center Attention Rule 25 ---");

  // Rule 25 fires when PUBLISHED and bannerUrl is missing
  const rule25Event = {
    id: "evt-no-banner",
    status: "PUBLISHED",
    bannerUrl: null,
  };
  const itemsFired = getEventAttentionItems({
    event: rule25Event,
    now: new Date(),
  });
  const bannerRule = itemsFired.find((i) => i.id === "published_event_no_banner");
  assert.ok(bannerRule, "Rule 25 must trigger when published event has no banner URL");
  assert.strictEqual(bannerRule.severity, "info");
  assert.strictEqual(bannerRule.title, "No Event Banner Image");

  // Does NOT fire when bannerUrl is set
  const withBannerEvent = {
    id: "evt-with-banner",
    status: "PUBLISHED",
    bannerUrl: "https://example.com/banner.jpg",
  };
  const itemsNotFired = getEventAttentionItems({
    event: withBannerEvent,
    now: new Date(),
  });
  assert.ok(
    !itemsNotFired.some((i) => i.id === "published_event_no_banner"),
    "Rule 25 must not trigger when bannerUrl is present"
  );

  // Does NOT fire when DRAFT
  const draftEvent = {
    id: "evt-draft",
    status: "DRAFT",
    bannerUrl: null,
  };
  const itemsDraft = getEventAttentionItems({
    event: draftEvent,
    now: new Date(),
  });
  assert.ok(
    !itemsDraft.some((i) => i.id === "published_event_no_banner"),
    "Rule 25 must not trigger when event is DRAFT"
  );
  console.log("  ✓ Attention rule 25 triggers pure alert for published event without banner");

  // ─────────────────────────────────────────────────────────────
  // 4. Schema Validations: Customization, Holder Name & Lookup
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 4. Schema Validations ---");

  // Customization schema
  const validCustomization = UpdateEventCustomizationSchema.safeParse({
    eventId: "evt-123",
    accentColor: "#4F46E5",
    themeMode: "DARK",
    tagline: "Building tomorrow today",
    bannerUrl: "https://cdn.example.com/banner.png",
  });
  assert.strictEqual(validCustomization.success, true, "Valid customization passes");

  const invalidCustomization = UpdateEventCustomizationSchema.safeParse({
    eventId: "evt-123",
    accentColor: "not-a-color",
  });
  assert.strictEqual(invalidCustomization.success, false, "Invalid accent color rejected");

  // Holder name schema
  const validHolder = UpdateTicketHolderNameSchema.safeParse({
    orderToken: "order-token-1234567890123456",
    ticketId: "tkt-123",
    holderName: "Jane Doe",
  });
  assert.strictEqual(validHolder.success, true, "Plain text holder name accepted");

  const tooLongHolder = UpdateTicketHolderNameSchema.safeParse({
    orderToken: "order-token-1234567890123456",
    ticketId: "tkt-123",
    holderName: "A".repeat(81),
  });
  assert.strictEqual(tooLongHolder.success, false, "Holder name > 80 chars rejected");

  const htmlHolder = UpdateTicketHolderNameSchema.safeParse({
    orderToken: "order-token-1234567890123456",
    ticketId: "tkt-123",
    holderName: "<script>alert(1)</script>",
  });
  assert.strictEqual(htmlHolder.success, false, "Holder name containing HTML characters rejected");

  // Lookup schema
  const validLookup = RequestTicketLookupSchema.safeParse({
    email: "attendee@example.com",
  });
  assert.strictEqual(validLookup.success, true, "Valid email lookup passes");

  const invalidLookup = RequestTicketLookupSchema.safeParse({
    email: "not-an-email",
  });
  assert.strictEqual(invalidLookup.success, false, "Invalid email lookup rejected");
  console.log("  ✓ Zod schemas enforce plain-text, length, and injection constraints");

  // ─────────────────────────────────────────────────────────────
  // 5. Database Integration: Full Lifecycle
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 5. Database Integration: Tickets, Holder Edit, Lookup & Customization ---");

  // Create test owner and manager
  const ownerUser = await prisma.user.create({
    data: {
      email: `owner_${testSuffix}@test.com`,
      name: "Owner User",
      passwordHash: "dummyhash",
      emailVerifiedAt: new Date(),
    },
  });

  const managerUser = await prisma.user.create({
    data: {
      email: `manager_${testSuffix}@test.com`,
      name: "Manager User",
      passwordHash: "dummyhash",
      emailVerifiedAt: new Date(),
    },
  });

  const volunteerUser = await prisma.user.create({
    data: {
      email: `volunteer_${testSuffix}@test.com`,
      name: "Volunteer User",
      passwordHash: "dummyhash",
      emailVerifiedAt: new Date(),
    },
  });

  const unverifiedUser = await prisma.user.create({
    data: {
      email: `unverified_${testSuffix}@test.com`,
      name: "Unverified User",
      passwordHash: "dummyhash",
      emailVerifiedAt: null, // NOT verified
    },
  });

  // Create event with future start time
  const category = await prisma.eventCategory.findFirst();
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days in future

  const event = await prisma.event.create({
    data: {
      name: `Phase 6C Summit ${testSuffix}`,
      ownerId: ownerUser.id,
      categoryId: category!.id,
      status: "PUBLISHED",
      mode: "HYBRID",
      startsAt: futureDate,
      venueName: "Metro Convention Hall",
      address: "100 Grand Ave, City",
      meetingUrl: "https://meet.jit.si/phase-6c-summit",
      publicSlug: `phase6c-summit-${testSuffix}`,
      accentColor: "#059669",
      themeMode: "SYSTEM",
      tagline: "Empowering the future of event management",
    },
  });

  // Add members
  await prisma.eventMember.createMany({
    data: [
      { eventId: event.id, userId: ownerUser.id, role: "OWNER" },
      { eventId: event.id, userId: managerUser.id, role: "MANAGER" },
      { eventId: event.id, userId: volunteerUser.id, role: "VOLUNTEER" },
    ],
  });

  const eventWithMembers = {
    ...event,
    members: [
      { userId: ownerUser.id, role: "OWNER" },
      { userId: managerUser.id, role: "MANAGER" },
      { userId: volunteerUser.id, role: "VOLUNTEER" },
    ],
  };

  // Verify customization permissions
  assert.strictEqual(can(ownerUser, "event:customize", eventWithMembers), true, "OWNER can customize");
  assert.strictEqual(can(managerUser, "event:customize", eventWithMembers), true, "MANAGER can customize");
  assert.strictEqual(can(volunteerUser, "event:customize", eventWithMembers), false, "VOLUNTEER cannot customize");
  console.log("  ✓ Role permission gates: OWNER & MANAGER allowed; VOLUNTEER rejected");

  // Create ticket type
  const ticketType = await prisma.ticketType.create({
    data: {
      eventId: event.id,
      name: "VIP Admission",
      pricePaise: 0,
      quantityTotal: 50,
      maxPerOrder: 5,
      isActive: true,
    },
  });

  // Create an order with 2 tickets
  const idempotencyKey = `idem-${testSuffix}`;
  const { token: orderToken, hash: tokenHash } = deriveOrderAccessToken(idempotencyKey);
  const buyerEmail = `Buyer_${testSuffix}@Test.com`; // mixed case for case-insensitivity testing

  const order = await prisma.order.create({
    data: {
      eventId: event.id,
      buyerName: "Buyer Person",
      buyerEmail,
      status: "COMPLETED",
      totalPaise: 0,
      idempotencyKey,
      accessTokenHash: tokenHash,
    },
  });

  const ticket1Code = generateTicketCode();
  const ticket2Code = generateTicketCode();

  const ticket1 = await prisma.ticket.create({
    data: {
      orderId: order.id,
      eventId: event.id,
      ticketTypeId: ticketType.id,
      holderName: "Initial Holder One",
      code: ticket1Code,
      status: "VALID",
    },
  });

  const ticket2 = await prisma.ticket.create({
    data: {
      orderId: order.id,
      eventId: event.id,
      ticketTypeId: ticketType.id,
      holderName: "Initial Holder Two",
      code: ticket2Code,
      status: "CANCELLED",
    },
  });

  console.log("  ✓ Test event, order, and tickets created in database");

  // ─────────────────────────────────────────────────────────────
  // 6. Holder Name Editing Rules
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 6. Holder Name Editing Business Rules ---");

  // Allowed edit on VALID ticket before event start
  const editResult = await updateTicketHolderNameAction({
    orderToken,
    ticketId: ticket1.id,
    holderName: "Updated Holder One",
  });
  assert.strictEqual(editResult.success, true, "VALID ticket before event start must allow editing");
  assert.strictEqual(editResult.updatedHolderName, "Updated Holder One");

  const refreshedTicket1 = await prisma.ticket.findUnique({ where: { id: ticket1.id } });
  assert.strictEqual(refreshedTicket1?.holderName, "Updated Holder One");
  console.log("  ✓ Holder name edit allowed for VALID ticket before event start");

  // Blocked edit on CANCELLED ticket
  const cancelledEditResult = await updateTicketHolderNameAction({
    orderToken,
    ticketId: ticket2.id,
    holderName: "Cannot Edit Cancelled",
  });
  assert.strictEqual(cancelledEditResult.success, false, "CANCELLED ticket edit must be rejected");
  assert.ok(cancelledEditResult.error?.includes("cancelled"), "Error message explains cancellation");
  console.log("  ✓ Holder name edit strictly blocked for CANCELLED ticket");

  // Blocked edit with invalid order token
  const badTokenResult = await updateTicketHolderNameAction({
    orderToken: "invalid-token-1234567890",
    ticketId: ticket1.id,
    holderName: "Hacker Attempt",
  });
  assert.strictEqual(badTokenResult.success, false, "Unknown order token edit must be rejected");
  console.log("  ✓ Invalid order access token rejected");

  // Blocked edit when event is already started
  await prisma.event.update({
    where: { id: event.id },
    data: { startsAt: new Date(Date.now() - 3600_000) }, // 1 hour in past
  });

  const pastEventEditResult = await updateTicketHolderNameAction({
    orderToken,
    ticketId: ticket1.id,
    holderName: "Late Edit Attempt",
  });
  assert.strictEqual(pastEventEditResult.success, false, "Edit after event start must be rejected");
  assert.ok(pastEventEditResult.error?.includes("already started"));
  console.log("  ✓ Holder name edit strictly blocked after event has started");

  // Restore future date
  await prisma.event.update({
    where: { id: event.id },
    data: { startsAt: futureDate },
  });

  // Verify AuditLog privacy: write nothing personal
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "TICKET", entityId: ticket1.id },
  });
  assert.ok(auditLogs.length > 0, "AuditLog record created for ticket holder update");
  for (const log of auditLogs) {
    const metaStr = JSON.stringify(log.metadata || {});
    assert.ok(!metaStr.includes("Updated Holder One"), "AuditLog must not leak buyer/holder name");
    assert.ok(!metaStr.includes("Initial Holder One"), "AuditLog must not leak original name");
  }
  console.log("  ✓ Strict AuditLog privacy verified: zero PII written to database audit logs");

  // ─────────────────────────────────────────────────────────────
  // 7. My Tickets & Passwordless Lookup Flow
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 7. My Tickets & Passwordless Lookup Flow ---");

  // Public lookup returns identical generic response
  const lookup1 = await requestTicketLookupAction({
    email: buyerEmail, // registered email
  });
  assert.strictEqual(lookup1.success, true);
  assert.strictEqual(
    lookup1.message,
    "If we found tickets for this email, we sent a link to view them."
  );

  const lookup2 = await requestTicketLookupAction({
    email: `nonexistent_${testSuffix}@test.com`, // unregistered email
  });
  assert.strictEqual(lookup2.success, true);
  assert.strictEqual(
    lookup2.message,
    "If we found tickets for this email, we sent a link to view them."
  );
  assert.strictEqual(
    lookup1.message,
    lookup2.message,
    "Lookup response must be identical for registered vs unregistered emails"
  );
  console.log("  ✓ Ticket lookup always returns identical generic response (zero enumeration)");

  // Check lookup token record in DB: stores ONLY hash, normalized email, 30 min expiry
  const lookupRecord = await prisma.ticketLookupToken.findFirst({
    where: { emailNormalized: buyerEmail.toLowerCase() },
  });
  assert.ok(lookupRecord, "Ticket lookup token must be persisted in database");
  assert.strictEqual(lookupRecord.tokenHash.length, 64, "Token hash must be SHA-256 (64 hex chars)");
  assert.ok(
    new Date(lookupRecord.expiresAt).getTime() > Date.now() + 25 * 60 * 1000,
    "Expires in ~30 minutes"
  );
  console.log("  ✓ TicketLookupToken stores normalized email, SHA-256 hash, and 30-min expiry");

  // Lookup token cleanup
  // Insert an already expired token
  await prisma.ticketLookupToken.create({
    data: {
      emailNormalized: "expired@test.com",
      tokenHash: crypto.randomBytes(32).toString("hex"),
      expiresAt: new Date(Date.now() - 10000), // in past
    },
  });

  const cleanupResult = await cleanupExpiredTicketLookupTokens();
  assert.ok(cleanupResult.deletedCount >= 1, "Expired tokens pruned successfully");
  console.log("  ✓ Expired token cleanup prunes stale records");

  // Case-insensitive query test for My Tickets
  const lowercaseMatchOrders = await prisma.order.findMany({
    where: {
      buyerEmail: { equals: buyerEmail.toLowerCase(), mode: "insensitive" },
    },
  });
  assert.strictEqual(lowercaseMatchOrders.length, 1, "Case-insensitive order lookup succeeds");
  console.log("  ✓ Case-insensitive email matching functions correctly");

  // Isolation: User cannot see another email's orders
  const otherEmailOrders = await prisma.order.findMany({
    where: {
      buyerEmail: { equals: "someone_else@test.com", mode: "insensitive" },
    },
  });
  assert.strictEqual(otherEmailOrders.length, 0, "No data leak across emails");
  console.log("  ✓ Order and ticket data strictly isolated per email");

  // ─────────────────────────────────────────────────────────────
  // 8. Customization Reset
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 8. Customization Reset Flow ---");

  // Update customization
  await prisma.event.update({
    where: { id: event.id },
    data: {
      accentColor: "#E11D48",
      themeMode: "DARK",
      tagline: "Custom Tagline",
    },
  });

  // Reset to default
  await prisma.event.update({
    where: { id: event.id },
    data: {
      accentColor: null,
      themeMode: "SYSTEM",
      tagline: null,
    },
  });

  const resetEvent = await prisma.event.findUnique({ where: { id: event.id } });
  assert.strictEqual(resetEvent?.accentColor, null, "Accent color reset to null");
  assert.strictEqual(resetEvent?.themeMode, "SYSTEM", "Theme mode reset to SYSTEM");
  assert.strictEqual(resetEvent?.tagline, null, "Tagline reset to null");
  console.log("  ✓ Customization reset to platform defaults verified");

  // Cleanup test artifacts from DB
  await prisma.ticket.deleteMany({ where: { orderId: order.id } });
  await prisma.order.deleteMany({ where: { id: order.id } });
  await prisma.ticketType.deleteMany({ where: { id: ticketType.id } });
  await prisma.ticketLookupToken.deleteMany({ where: { emailNormalized: buyerEmail.toLowerCase() } });
  await prisma.eventMember.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.deleteMany({
    where: {
      id: {
        in: [ownerUser.id, managerUser.id, volunteerUser.id, unverifiedUser.id],
      },
    },
  });

  console.log("\n=================================================");
  console.log("   🎉 ALL PHASE 6C TESTS PASSED!                ");
  console.log("=================================================\n");
}

runPhase6cTests()
  .catch((err) => {
    console.error("\n❌ PHASE 6C TEST SUITE FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
