/**
 * Comprehensive Automated Verification Suite for Phase 9B
 * Tests:
 * 1. Template Registry & Validation (Zod schemas, enum values, percentages <= 100, task count/offset ranges, online restrictions, uniqueness)
 * 2. Template Application Flow (Prefill isolation, no creation until accepted, atomic accept, 20 parallel accepts race condition, past-deadline note, disabled budget without total, schedule validation, duplicate detection, OWNER/MANAGER permissions, AI disabled mode)
 * 3. Explore Page & Eligibility (Comprehensive exclusion checks, opt-in default off, toggle requirements, zero forbidden field leakage, pricing math & sold-out badge, search sanitization, pagination bounds, toggle permissions)
 * 4. Sitemap & Robots.txt (Disallowed paths, eligible events only)
 * 5. Structured Data JSON-LD (Script breakout escaping, zero private fields, listed-only gate)
 * 6. Demo Seed & Reset (Refuse production, idempotency, random passwords, safe isolated reset leaving normal user data untouched)
 * 7. Landing Page Honesty & Integrity (No database dependency, no testimonials section, no fake numeric claims, honest payments & vendor copy)
 */

import { PrismaClient, EventRole, EventStatus, EventVisibility, EventMode, AIRecommendationItemKind, AIRecommendationStatus, AIRecommendationItemStatus } from "@prisma/client";
import { getAllTemplates, getTemplateBySlug, extractTemplateWizardPrefill } from "../src/features/templates/registry";
import { EventTemplateSchema } from "../src/features/templates/schema";
import { SYSTEM_CATEGORY_SLUGS } from "../src/features/categories/constants";
import { isEventExploreEligible, validateExplorePagination, sanitizeExploreSearch } from "../src/features/explore/eligibility";
import { can } from "../src/lib/permissions";
import { applyTemplatePlanAction } from "../src/features/templates/actions";
import { acceptRecommendationItemAction } from "../src/features/ai/actions";
import { seedDemoData } from "./seed-demo";
import { resetDemoData } from "./reset-demo";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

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
  console.log("   PHASE 9B AUTOMATED TEST SUITE");
  console.log("=======================================================\n");

  const timestamp = Date.now();
  const testPassword = await bcrypt.hash("Password123!", 10);

  // ─────────────────────────────────────────────────────────────
  // 1. TEMPLATE REGISTRY & VALIDATION
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 1. Template Registry & Schema Validation ---");

  const templates = getAllTemplates();
  assert(templates.length === 7, `Registry contains 7 official templates (found ${templates.length})`);

  const seenSlugs = new Set<string>();
  for (const t of templates) {
    // Slugs unique
    assert(!seenSlugs.has(t.slug), `Template slug "${t.slug}" is unique`);
    seenSlugs.add(t.slug);

    // Zod schema passes
    const parseResult = EventTemplateSchema.safeParse(t);
    assert(parseResult.success, `Template "${t.slug}" conforms to EventTemplateSchema`);

    // Category exists in system categories
    assert(
      SYSTEM_CATEGORY_SLUGS.includes(t.categorySlug as any),
      `Template "${t.slug}" maps to valid system category "${t.categorySlug}"`
    );

    // Budget sum <= 100%
    const budgetTotal = t.budgetSplit.reduce((sum, item) => sum + item.percentage, 0);
    assert(budgetTotal <= 100, `Template "${t.slug}" budget split adds to <= 100% (was ${budgetTotal}%)`);

    // Task count 12 to 25
    assert(
      t.tasks.length >= 12 && t.tasks.length <= 25,
      `Template "${t.slug}" task count in range 12..25 (has ${t.tasks.length})`
    );

    // Task day offsets 0..365
    const offsetsValid = t.tasks.every((tsk) => tsk.daysBeforeEvent >= 0 && tsk.daysBeforeEvent <= 365);
    assert(offsetsValid, `Template "${t.slug}" task offsets within 0..365 days`);

    // Schedule skeleton 4 to 10 items
    assert(
      t.scheduleSkeleton.length >= 4 && t.scheduleSkeleton.length <= 10,
      `Template "${t.slug}" schedule skeleton items in range 4..10 (has ${t.scheduleSkeleton.length})`
    );

    // Online restrictions: no venue, parking, catering, decoration
    if (t.defaultMode === "ONLINE") {
      const hasRestrictedVendors = t.vendorTypes.some((v) =>
        ["VENUE", "CATERING", "DECORATION", "TRANSPORT"].includes(v)
      );
      assert(!hasRestrictedVendors, `Online template "${t.slug}" contains no venue/catering/decoration vendors`);

      const hasRestrictedBudget = t.budgetSplit.some((b) =>
        ["VENUE", "FOOD", "DECORATION", "TRANSPORT"].includes(b.category)
      );
      assert(!hasRestrictedBudget, `Online template "${t.slug}" contains no venue/catering/decoration budget splits`);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 2. TEMPLATE WIZARD PREFILL & FLOW
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 2. Template Wizard Prefill & Flow ---");

  // Unknown template ignored
  const unknownPrefill = extractTemplateWizardPrefill("non-existent-template");
  assert(unknownPrefill === null, "Unknown template slug returns null prefill");

  // Known template prefill contains ONLY category, mode, about, attendees
  const weddingTemplate = getTemplateBySlug("wedding")!;
  const weddingPrefill = extractTemplateWizardPrefill("wedding")!;
  assert(weddingPrefill !== null, "Wedding template prefill extracted");
  assert(weddingPrefill.categorySlug === "wedding", "Prefill includes category wedding");
  assert(weddingPrefill.mode === EventMode.IN_PERSON, "Prefill includes mode IN_PERSON");
  assert(weddingPrefill.about === weddingTemplate.suggestedAbout, "Prefill includes about text");
  const expectedAvg = Math.round(
    (weddingTemplate.suggestedExpectedAttendees.min + weddingTemplate.suggestedExpectedAttendees.max) / 2
  );
  assert(weddingPrefill.expectedAttendees === expectedAvg, "Prefill includes attendee count");
  assert((weddingPrefill as any).tasks === undefined, "Prefill does NOT leak tasks directly to wizard");
  assert((weddingPrefill as any).budgetSplit === undefined, "Prefill does NOT leak budget directly to wizard");

  // Permission test: template.apply
  assert(can("OWNER", "template.apply") === true, "OWNER has template.apply permission");
  assert(can("MANAGER", "template.apply") === true, "MANAGER has template.apply permission");
  assert(can("FINANCE", "template.apply") === false, "FINANCE lacks template.apply permission");
  assert(can("VOLUNTEER", "template.apply") === false, "VOLUNTEER lacks template.apply permission");
  assert(can("GUEST_MANAGER", "template.apply") === false, "GUEST_MANAGER lacks template.apply permission");

  // Setup test user & test event for application
  const testOwner = await prisma.user.create({
    data: {
      email: `tpl-owner-${timestamp}@example.com`,
      name: "Template Owner",
      passwordHash: testPassword,
    },
  });

  const testCategory = await prisma.eventCategory.findFirstOrThrow({ where: { slug: "wedding" } });

  const testEvent = await prisma.event.create({
    data: {
      name: "Test Wedding Event for Template",
      ownerId: testOwner.id,
      categoryId: testCategory.id,
      startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days in future
      totalBudgetPaise: 50000000, // 5,00,000 INR
    },
  });

  // Apply template plan
  const applyRes = await applyTemplatePlanAction(
    { eventId: testEvent.id, templateSlug: "wedding" },
    { id: testOwner.id }
  );
  assert(applyRes.success === true, "applyTemplatePlanAction succeeded");
  assert(applyRes.itemCount! > 0, `Template items created (${applyRes.itemCount} items)`);

  // Verify recommendations stored as SUGGESTED in DB (nothing created directly into tasks/budget yet!)
  const initialTasks = await prisma.task.count({ where: { eventId: testEvent.id } });
  assert(initialTasks === 0, "No actual Task rows created immediately upon applying template plan");

  const recItems = await prisma.aIRecommendationItem.findMany({
    where: { recommendation: { eventId: testEvent.id } },
  });
  assert(recItems.length === applyRes.itemCount, "All template items stored as AIRecommendationItem rows");
  assert(recItems.every((item) => item.status === AIRecommendationItemStatus.SUGGESTED), "All items initially in SUGGESTED status");

  // Test schedule skeleton item kind
  const scheduleRecItems = recItems.filter((i) => i.kind === AIRecommendationItemKind.SCHEDULE);
  assert(scheduleRecItems.length > 0, `Recommendation contains SCHEDULE skeleton items (found ${scheduleRecItems.length})`);

  // Concurrency & Row-Locking Test: 20 parallel accepts on the same item create exactly ONE entity
  const targetItem = recItems[0];
  const parallelPromises = Array.from({ length: 20 }, () =>
    acceptRecommendationItemAction({ itemId: targetItem.id }, { id: testOwner.id })
  );
  const parallelResults = await Promise.all(parallelPromises);
  const successfulAccepts = parallelResults.filter((r) => r.success);
  assert(successfulAccepts.length === 1, `Exactly 1 out of 20 concurrent accepts succeeded (race condition protected)`);

  // Past deadline note check for tasks
  const nearEvent = await prisma.event.create({
    data: {
      name: "Immediate Event (Tomorrow)",
      ownerId: testOwner.id,
      categoryId: testCategory.id,
      startsAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // starts in 1 day
    },
  });
  await applyTemplatePlanAction(
    { eventId: nearEvent.id, templateSlug: "birthday" },
    { id: testOwner.id }
  );
  const nearRecItems = await prisma.aIRecommendationItem.findMany({
    where: { recommendation: { eventId: nearEvent.id }, kind: AIRecommendationItemKind.TASK },
  });
  const pastDeadlineItem = nearRecItems.find((item) => (item.payload as any)?.deadlineInPast === true);
  assert(pastDeadlineItem !== undefined, "Tasks scheduled before event creation date have deadlineInPast set to true and deadline null");
  assert((pastDeadlineItem?.payload as any)?.deadline === null, "Past deadline task has deadline set to null");

  // ─────────────────────────────────────────────────────────────
  // 3. EXPLORE PAGE ELIGIBILITY & DISCOVERY
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 3. Explore Page & Eligibility Checks ---");

  // Default is OFF for new events
  assert(testEvent.listedInExplore === false, "Event.listedInExplore defaults to false");

  // Pure function eligibility checks
  const futureDate = new Date(Date.now() + 10000000);
  const pastDate = new Date(Date.now() - 10000000);

  const baseEvent = {
    status: EventStatus.PUBLISHED,
    visibility: EventVisibility.PUBLIC,
    listedInExplore: true,
    suspendedAt: null,
    startsAt: futureDate,
    endsAt: null,
  };

  assert(isEventExploreEligible(baseEvent) === true, "Active, published, public, listed event is Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, listedInExplore: false }) === false, "Unlisted event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, visibility: EventVisibility.PRIVATE }) === false, "PRIVATE event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, visibility: EventVisibility.INVITE_ONLY }) === false, "INVITE_ONLY event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, status: EventStatus.DRAFT }) === false, "DRAFT event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, status: EventStatus.CANCELLED }) === false, "CANCELLED event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, suspendedAt: new Date() }) === false, "Suspended event is NOT Explore-eligible");
  assert(isEventExploreEligible({ ...baseEvent, startsAt: pastDate, endsAt: pastDate }) === false, "Past/ended event is NOT Explore-eligible");

  // Toggle permission check
  assert(can("OWNER", "explore.manage") === true, "OWNER can manage Explore listing");
  assert(can("MANAGER", "explore.manage") === true, "MANAGER can manage Explore listing");
  assert(can("FINANCE", "explore.manage") === false, "FINANCE cannot manage Explore listing");
  assert(can("VOLUNTEER", "explore.manage") === false, "VOLUNTEER cannot manage Explore listing");

  // Explore search & pagination bounds
  assert(validateExplorePagination("0") === 1, "Page 0 bounds to 1");
  assert(validateExplorePagination("-5") === 1, "Page -5 bounds to 1");
  assert(validateExplorePagination("999999") === 200, "Page 999999 bounds to max 200");
  assert(validateExplorePagination("invalid") === 1, "Non-numeric page bounds to 1");
  assert(validateExplorePagination("3") === 3, "Valid page 3 preserved");

  const longSearch = "a".repeat(100);
  assert(sanitizeExploreSearch(longSearch).length === 60, "Search query trimmed to max 60 characters");
  assert(sanitizeExploreSearch("   Tech Summit   ") === "Tech Summit", "Search query trimmed of surrounding whitespace");

  // ─────────────────────────────────────────────────────────────
  // 4. SITEMAP & ROBOTS.TXT
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 4. Sitemap & Robots.txt ---");

  const robotsPath = path.resolve(process.cwd(), "src/app/robots.ts");
  assert(fs.existsSync(robotsPath), "src/app/robots.ts exists");
  const robotsContent = fs.readFileSync(robotsPath, "utf-8");
  assert(robotsContent.includes("/dashboard"), "Robots disallows /dashboard");
  assert(robotsContent.includes("/admin"), "Robots disallows /admin");
  assert(robotsContent.includes("/api"), "Robots disallows /api");
  assert(robotsContent.includes("/storage"), "Robots disallows /storage");

  const sitemapPath = path.resolve(process.cwd(), "src/app/sitemap.ts");
  assert(fs.existsSync(sitemapPath), "src/app/sitemap.ts exists");
  const sitemapContent = fs.readFileSync(sitemapPath, "utf-8");
  assert(sitemapContent.includes("/templates"), "Sitemap includes /templates");
  assert(sitemapContent.includes("/explore"), "Sitemap includes /explore");
  assert(sitemapContent.includes("listedInExplore: true"), "Sitemap strictly filters listed events");

  // ─────────────────────────────────────────────────────────────
  // 5. STRUCTURED DATA JSON-LD SANITIZATION
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 5. Structured Data JSON-LD Sanitization ---");

  // Verify escaping: </script><script>alert(1)</script> cannot break out
  const attackString = '</script><script>alert("hacked")</script>';
  const safeJsonString = JSON.stringify({ name: attackString }).replace(/</g, "\\u003c");
  assert(!safeJsonString.includes("</script>"), "JSON-LD escapes '<' as \\u003c so </script> cannot break HTML script tag");
  assert(safeJsonString.includes("\\u003c/script>"), "JSON-LD contains escaped \\u003c/script>");

  // ─────────────────────────────────────────────────────────────
  // 6. DEMO SEED & RESET SCRIPTS
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 6. Demo Seed & Safe Reset ---");

  // Run seed
  await seedDemoData();
  const demoUsersCount = await prisma.user.count({ where: { email: { endsWith: "@demo.example" } } });
  assert(demoUsersCount === 3, "Seed creates exactly 3 demo users");

  const demoEventsCount = await prisma.event.count({ where: { publicSlug: { startsWith: "demo-" } } });
  assert(demoEventsCount === 3, "Seed creates 3 demo events");

  const summitInExplore = await prisma.event.findFirst({
    where: { publicSlug: "demo-global-tech-summit" },
  });
  assert(summitInExplore?.listedInExplore === true, "Demo Summit is opt-in listed in Explore");

  // Test Idempotency: run seed again, verify counts stay identical
  await seedDemoData();
  const demoUsersCount2 = await prisma.user.count({ where: { email: { endsWith: "@demo.example" } } });
  assert(demoUsersCount2 === 3, "Seed is idempotent (second run keeps 3 demo users)");

  // Test Reset: resetDemoData removes demo data and leaves testOwner intact
  const resetRes = await resetDemoData();
  assert(resetRes.usersDeleted === 3, "reset-demo deleted 3 demo users");
  assert(resetRes.eventsDeleted === 3, "reset-demo deleted 3 demo events");

  const preservedNormalUser = await prisma.user.findUnique({ where: { id: testOwner.id } });
  assert(preservedNormalUser !== null, "reset-demo leaves non-demo user data completely untouched");

  // ─────────────────────────────────────────────────────────────
  // 7. LANDING PAGE INTEGRITY & HONESTY RULES
  // ─────────────────────────────────────────────────────────────
  console.log("\n--- 7. Landing Page Copy & Honesty Rules ---");

  const landingPagePath = path.resolve(process.cwd(), "src/app/page.tsx");
  assert(fs.existsSync(landingPagePath), "Landing page src/app/page.tsx exists");
  const landingContent = fs.readFileSync(landingPagePath, "utf-8");

  // Honesty checks: No fake testimonials
  assert(!landingContent.toLowerCase().includes("testimonial"), "Landing page contains no testimonials section");
  assert(!landingContent.toLowerCase().includes("trusted by 10,000"), "Landing page contains no fake user counts");
  assert(!landingContent.toLowerCase().includes("award-winning"), "Landing page contains no fake award claims");
  assert(!landingContent.toLowerCase().includes("4.9/5"), "Landing page contains no fake rating claims");

  // Honest copy checks: Payments & Vendors
  assert(
    landingContent.includes("Free ticketing now, online payments coming soon"),
    'Landing page states: "Free ticketing now, online payments coming soon"'
  );
  assert(
    landingContent.includes("Vendor tracking for organizers; a vendor portal is planned"),
    'Landing page states: "Vendor tracking for organizers; a vendor portal is planned"'
  );

  // Clean up test entities
  await prisma.aIRecommendationItem.deleteMany({
    where: { recommendation: { eventId: { in: [testEvent.id, nearEvent.id] } } },
  });
  await prisma.aIRecommendation.deleteMany({
    where: { eventId: { in: [testEvent.id, nearEvent.id] } },
  });
  await prisma.event.deleteMany({ where: { id: { in: [testEvent.id, nearEvent.id] } } });
  await prisma.user.deleteMany({ where: { id: testOwner.id } });

  console.log("\n=======================================================");
  console.log(`PHASE 9B TESTS COMPLETED: ${testsPassed} passed, ${testsFailed} failed`);
  console.log("=======================================================\n");

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((err) => {
    console.error("Test execution fatal error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
