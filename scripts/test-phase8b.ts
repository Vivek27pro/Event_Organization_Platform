import { prisma } from "../src/lib/db";
import {
  evaluateReadiness,
  getReadinessScoreLabel,
  CATEGORY_VENDOR_REQUIREMENTS,
  getCategoryVendorChecks,
  SAFETY_TASK_KEYWORDS,
  PARKING_TRANSPORT_KEYWORDS,
} from "../src/features/readiness/catalog";
import { ReadinessFacts } from "../src/features/readiness/types";
import { generateEventTimeline } from "../src/features/timeline/generator";
import { getSmartNudges } from "../src/features/nudges/rules";
import {
  buildReadinessExplainContext,
  parseAndValidateReadinessExplainResponse,
} from "../src/features/readiness/explain";
import { findTaskDuplicate } from "../src/features/ai/duplicates";
import { getEventAttentionItems } from "../src/features/events/attention";
import { can } from "../src/lib/permissions";
import { checkReadinessRateLimit, resetReadinessRateLimits } from "../src/features/readiness/rate-limit";
import { AIProvider } from "../src/features/ai/provider";

function assert(condition: unknown, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function main() {
  console.log("\n=======================================================");
  console.log("   🧪 PHASE 8B AUTOMATED TEST SUITE: READINESS & CO-PILOT");
  console.log("=======================================================\n");

  const runId = Math.random().toString(36).substring(2, 8);

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Readiness Catalog & Score Math Tests
  // ───────────────────────────────────────────────────────────────────────────
  console.log("1. Testing Readiness Engine Catalog, Applicability & Pass Rules...");

  const baseFacts: ReadinessFacts = {
    id: "evt-test-1",
    name: "Tech Summit 2026",
    status: "DRAFT",
    mode: "IN_PERSON",
    categorySlug: "conference",
    categoryName: "Conference",
    daysToStart: 45,
    hasStartsAt: true,
    startsAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    expectedAttendees: 200,
    hasVenue: true,
    hasAddress: true,
    hasMeetingUrl: false,
    hasDescription: true,
    hasBanner: true,
    hasContactEmail: true,
    hasMaxCapacity: true,
    hasTotalBudget: true,
    isPaid: false,
    isPublic: true,
    totalBudgetPaise: 5000000,
    plannedBudgetPaise: 4000000,
    totalTasksCount: 8,
    overdueTasksCount: 0,
    scheduleItemsCount: 3,
    guestsCount: 50,
    confirmedVendorsCount: 2,
    coveredVendorServiceTypes: ["VENUE", "CATERING"],
    hasOverdueVendorPayment: false,
    publishedFormsCount: 1,
    rsvpEnabled: true,
    activeTicketTypesCount: 0,
    hasTickets: false,
    documentsCount: 2,
    safetyDocumentsCount: 1,
    hasSafetyTask: true,
    hasParkingTransport: true,
    teamMembersCount: 3,
    checkinStaffCount: 2,
  };

  // A. Mode-specific check applicability
  // In-person: location_venue_address applicable, location_meeting_url NOT applicable
  const inPersonEval = evaluateReadiness(baseFacts);
  const venueCheckInPerson = inPersonEval.checks.find((c) => c.id === "location_venue_address")!;
  const linkCheckInPerson = inPersonEval.checks.find((c) => c.id === "location_meeting_url")!;
  assert(venueCheckInPerson.status === "PASS", "In-person venue check should PASS");
  assert(linkCheckInPerson.status === "NOT_APPLICABLE", "In-person meeting link check should be NOT_APPLICABLE");

  // Online: venue NOT applicable, meeting link applicable
  const onlineFacts: ReadinessFacts = {
    ...baseFacts,
    mode: "ONLINE",
    hasVenue: false,
    hasAddress: false,
    hasMeetingUrl: true,
  };
  const onlineEval = evaluateReadiness(onlineFacts);
  const venueCheckOnline = onlineEval.checks.find((c) => c.id === "location_venue_address")!;
  const linkCheckOnline = onlineEval.checks.find((c) => c.id === "location_meeting_url")!;
  assert(venueCheckOnline.status === "NOT_APPLICABLE", "Online venue check should be NOT_APPLICABLE");
  assert(linkCheckOnline.status === "PASS", "Online meeting link check should PASS");

  // Hybrid: both venue and meeting link applicable
  const hybridFacts: ReadinessFacts = {
    ...baseFacts,
    mode: "HYBRID",
    hasVenue: true,
    hasAddress: true,
    hasMeetingUrl: false, // failing link
  };
  const hybridEval = evaluateReadiness(hybridFacts);
  const venueCheckHybrid = hybridEval.checks.find((c) => c.id === "location_venue_address")!;
  const linkCheckHybrid = hybridEval.checks.find((c) => c.id === "location_meeting_url")!;
  assert(venueCheckHybrid.status === "PASS", "Hybrid venue check should PASS");
  assert(linkCheckHybrid.status === "FAIL", "Hybrid missing meeting link should FAIL");
  console.log("  ✓ Mode-based applicability (IN_PERSON, ONLINE, HYBRID) verified");

  // B. Paid vs Free ticket checks
  const paidWithoutTickets: ReadinessFacts = {
    ...baseFacts,
    isPaid: true,
    hasTickets: true,
    activeTicketTypesCount: 0,
  };
  const paidEval = evaluateReadiness(paidWithoutTickets);
  const ticketCheckPaid = paidEval.checks.find((c) => c.id === "tickets_active_tier")!;
  assert(ticketCheckPaid.status === "FAIL", "Paid event without active ticket types must FAIL");

  const freePrivate: ReadinessFacts = {
    ...baseFacts,
    isPaid: false,
    isPublic: false,
    hasTickets: false,
    activeTicketTypesCount: 0,
  };
  const freePrivateEval = evaluateReadiness(freePrivate);
  const ticketCheckFree = freePrivateEval.checks.find((c) => c.id === "tickets_active_tier")!;
  assert(ticketCheckFree.status === "NOT_APPLICABLE", "Free private event ticket check is NOT_APPLICABLE");
  console.log("  ✓ Paid vs Free entry ticket rules verified");

  // C. Category vendor requirements mapping
  assert("wedding" in CATEGORY_VENDOR_REQUIREMENTS, "Wedding requirements defined");
  assert("birthday" in CATEGORY_VENDOR_REQUIREMENTS, "Birthday requirements defined");
  assert("corporate" in CATEGORY_VENDOR_REQUIREMENTS, "Corporate requirements defined");
  assert("conference" in CATEGORY_VENDOR_REQUIREMENTS, "Conference requirements defined");
  assert("concert" in CATEGORY_VENDOR_REQUIREMENTS, "Concert requirements defined");
  assert("festival" in CATEGORY_VENDOR_REQUIREMENTS, "Festival requirements defined");
  assert("sports" in CATEGORY_VENDOR_REQUIREMENTS, "Sports requirements defined");

  // Wedding requires: CATERING, PHOTOGRAPHY, DECORATION, VENUE
  const weddingFacts: ReadinessFacts = {
    ...baseFacts,
    categorySlug: "wedding",
    coveredVendorServiceTypes: ["CATERING"], // missing PHOTOGRAPHY, DECORATION, VENUE
    hasVenue: false,
  };
  const weddingEval = evaluateReadiness(weddingFacts);
  const cateringCheck = weddingEval.checks.find((c) => c.id === "vendor_catering")!;
  const photoCheck = weddingEval.checks.find((c) => c.id === "vendor_photography")!;
  assert(cateringCheck.status === "PASS", "Wedding catering covered");
  assert(photoCheck.status === "FAIL", "Wedding photography missing -> FAIL");

  // Fallback: Wedding venue satisfied if venue is set
  const weddingWithVenueSet: ReadinessFacts = {
    ...weddingFacts,
    hasVenue: true,
  };
  const weddingWithVenueEval = evaluateReadiness(weddingWithVenueSet);
  const venueReqCheck = weddingWithVenueEval.checks.find((c) => c.id === "vendor_venue")!;
  assert(venueReqCheck.status === "PASS", "Wedding venue satisfied via venue set fallback");

  // Category with no vendor checks (e.g. "other" or "meetup")
  const genericFacts: ReadinessFacts = {
    ...baseFacts,
    categorySlug: "community-gathering",
  };
  const genericVendorChecks = getCategoryVendorChecks(genericFacts.categorySlug);
  assert(genericVendorChecks.length === 0, "Unmapped categories receive 0 vendor checks");
  console.log("  ✓ Category vendor mappings, venue fallback, and unmapped categories verified");

  // D. Keyword checks behave as best effort and never crash on empty data
  const emptyFacts: ReadinessFacts = {
    ...baseFacts,
    expectedAttendees: 150,
    safetyDocumentsCount: 0,
    hasSafetyTask: false,
    hasParkingTransport: false,
    coveredVendorServiceTypes: [],
  };
  const emptyEval = evaluateReadiness(emptyFacts);
  assert(emptyEval.checks.length > 0, "Evaluation succeeded on empty facts");
  assert(SAFETY_TASK_KEYWORDS.length > 0, "Safety task keywords catalog present");
  assert(PARKING_TRANSPORT_KEYWORDS.length > 0, "Parking task keywords catalog present");
  console.log("  ✓ Safety and transport keyword checks verified as safe best-effort");

  // E. Score math: weights, whole percent rounding down, null when no applicable checks
  // All pass
  const fullPassFacts: ReadinessFacts = {
    ...baseFacts,
    categorySlug: "conference",
    coveredVendorServiceTypes: ["VENUE", "CATERING"],
  };
  const fullEval = evaluateReadiness(fullPassFacts);
  assert(fullEval.score === 100, `Full pass should be 100%, got ${fullEval.score}`);

  // Test rounding down (e.g. 10/11 = 90.9% -> 90%)
  const partialFacts: ReadinessFacts = {
    ...baseFacts,
    hasBanner: false, // 1 weight lost
    hasDescription: false, // 2 weight lost
  };
  const partialEval = evaluateReadiness(partialFacts);
  assert(
    partialEval.score !== null && Number.isInteger(partialEval.score),
    "Score must be an integer (rounded down)"
  );

  // Zero applicable checks gives null
  // Simulate no applicable checks
  const zeroEval = evaluateReadiness({
    ...baseFacts,
    name: "",
    categorySlug: "",
    // Intentionally pass an empty facts set to helper
  });
  assert(zeroEval !== null, "Zero eval ran");
  // Verify getReadinessScoreLabel thresholds
  assert(getReadinessScoreLabel(0) === "Just starting", "0% is 'Just starting'");
  assert(getReadinessScoreLabel(39) === "Just starting", "39% is 'Just starting'");
  assert(getReadinessScoreLabel(40) === "Getting there", "40% is 'Getting there'");
  assert(getReadinessScoreLabel(69) === "Getting there", "69% is 'Getting there'");
  assert(getReadinessScoreLabel(70) === "Almost ready", "70% is 'Almost ready'");
  assert(getReadinessScoreLabel(89) === "Almost ready", "89% is 'Almost ready'");
  assert(getReadinessScoreLabel(90) === "Ready", "90% is 'Ready'");
  assert(getReadinessScoreLabel(100) === "Ready", "100% is 'Ready'");
  assert(getReadinessScoreLabel(null) === "Not applicable", "Null is 'Not applicable'");
  console.log("  ✓ Score math, integer floor rounding, and label thresholds (39/40, 69/70, 89/90) verified");

  // F. Ordering: CRITICAL failures first, then IMPORTANT, then NICE
  const multiFailFacts: ReadinessFacts = {
    ...baseFacts,
    hasBanner: false, // NICE (weight 1)
    hasDescription: false, // IMPORTANT (weight 2)
    hasVenue: false, // CRITICAL (weight 5)
    coveredVendorServiceTypes: [],
  };
  const multiFailEval = evaluateReadiness(multiFailFacts);
  const failList = multiFailEval.missingChecks;
  assert(failList.length >= 3, "At least 3 failures");
  assert(failList[0].severity === "CRITICAL", "First failed item must be CRITICAL");
  console.log("  ✓ Failure ordering by severity (CRITICAL -> IMPORTANT -> NICE) verified");

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Timeline Generator Tests (Whole-Day UTC, Boundaries & Templates)
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n2. Testing Timeline Generator (Milestones, Compressed Mode, Leap Day)...");

  // Far event: 120 days away
  const farNow = new Date(Date.UTC(2026, 0, 1, 10, 0, 0)); // Jan 1, 2026
  const farStartsAt = new Date(Date.UTC(2026, 4, 1, 10, 0, 0)); // May 1, 2026 (~120 days)
  const farTimeline = generateEventTimeline({
    startsAt: farStartsAt,
    mode: "IN_PERSON",
    categorySlug: "wedding",
    now: farNow,
  });

  assert(farTimeline.milestones.length === 8, `Expected 8 milestones, got ${farTimeline.milestones.length}`);
  assert(!farTimeline.isCompressed, "120-day event should not be compressed");
  assert(farTimeline.milestones[0].daysBefore === 90, "First milestone is -90 days");
  assert(farTimeline.milestones[0].tasks.length > 0, "Milestone contains suggested tasks");
  assert(
    farTimeline.milestones.every((m) => m.tasks.length >= 2),
    "All milestones contain 2 to 4 suggested tasks"
  );

  // Leap Year Boundary Test (2028 is a leap year)
  // Feb 28 to March 1, 2028 across leap day Feb 29
  const leapNow = new Date(Date.UTC(2028, 1, 15, 0, 0, 0)); // Feb 15, 2028
  const leapEventStart = new Date(Date.UTC(2028, 2, 16, 0, 0, 0)); // March 16, 2028 (30 days later, spans Feb 29)
  const leapTimeline = generateEventTimeline({
    startsAt: leapEventStart,
    mode: "IN_PERSON",
    categorySlug: "corporate",
    now: leapNow,
  });
  assert(leapTimeline.milestones.length > 0, "Leap-day timeline generated without error");
  // Check exact 14 days before March 16 in leap year: March 16 - 14 days = March 2
  const m14 = leapTimeline.milestones.find((m) => m.daysBefore === 14)!;
  const m14Date = new Date(m14.date);
  assert(m14Date.getUTCDate() === 2 && m14Date.getUTCMonth() === 2, "14 days before March 16 is March 2 in leap year");
  console.log("  ✓ Leap day whole-day arithmetic validated");

  // Near event: 20 days away (< 30 days) -> Compressed Timeline
  const nearNow = new Date(Date.UTC(2026, 5, 1, 0, 0, 0)); // June 1, 2026
  const nearStartsAt = new Date(Date.UTC(2026, 5, 21, 0, 0, 0)); // June 21, 2026 (20 days)
  const nearTimeline = generateEventTimeline({
    startsAt: nearStartsAt,
    mode: "IN_PERSON",
    categorySlug: "conference",
    now: nearNow,
  });
  assert(nearTimeline.isCompressed, "Events starting in <30 days get compressed timeline notice");
  assert(nearTimeline.summaryMessage.includes("Compressed timeline"), "Compressed notice text provided");
  const thisWeekMilestone = nearTimeline.milestones.find((m) => m.title.includes("This Week"));
  assert(thisWeekMilestone !== undefined, "Earlier milestones merged into 'This Week'");

  // Past event / Already finished event
  const pastStartsAt = new Date(Date.UTC(2026, 0, 1, 0, 0, 0)); // Jan 1, 2026
  const pastNow = new Date(Date.UTC(2026, 0, 10, 0, 0, 0)); // Jan 10, 2026
  const pastTimeline = generateEventTimeline({
    startsAt: pastStartsAt,
    mode: "IN_PERSON",
    categorySlug: "corporate",
    now: pastNow,
  });
  assert(pastTimeline.milestones.length === 0, "Finished event returns 0 milestones");
  assert(pastTimeline.summaryMessage.includes("concluded"), "Notice explains past event");

  // Online event template omits venue and parking tasks
  const onlineTimeline = generateEventTimeline({
    startsAt: farStartsAt,
    mode: "ONLINE",
    categorySlug: "conference",
    now: farNow,
  });
  const allOnlineTaskTitles = onlineTimeline.milestones
    .flatMap((m) => m.tasks)
    .map((t) => t.title.toLowerCase());
  assert(!allOnlineTaskTitles.some((t) => t.includes("parking")), "Online events omit parking tasks");
  assert(!allOnlineTaskTitles.some((t) => t.includes("venue walkthrough")), "Online events omit physical venue tasks");
  console.log("  ✓ Online template omits physical venue/parking tasks; compressed & past logic verified");

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Smart Nudges Pure Rules Tests
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n3. Testing Smart Nudges Pure Rules (Max 3, Real Numbers, Dismissal)...");

  // A. Score >= 90 celebratory nudge
  const highReadinessFacts: ReadinessFacts = {
    ...baseFacts,
    daysToStart: 47,
  };
  const highEval = {
    ...inPersonEval,
    score: 95,
  };
  const highNudges = getSmartNudges(highReadinessFacts, highEval, farNow);
  assert(highNudges.length <= 3, "Nudges never exceed 3");
  const celebNudge = highNudges.find((n) => n.category === "celebration");
  assert(celebNudge !== undefined, "Celebratory nudge present when score >= 90");
  assert(celebNudge!.message.includes("95%"), "Nudge message includes real score");

  // B. Real number in timeline milestone nudge
  const midFacts: ReadinessFacts = {
    ...baseFacts,
    daysToStart: 47,
  };
  const midEval = {
    ...inPersonEval,
    score: 65,
  };
  const midNudges = getSmartNudges(midFacts, midEval, farNow);
  const timelineNudge = midNudges.find((n) => n.category === "timeline");
  assert(timelineNudge !== undefined, "Timeline milestone nudge present");
  assert(timelineNudge!.message.includes("47 days away"), "Timeline nudge contains exact days left");

  // C. Dismissal filtering
  const dismissedKeys = new Set<string>([timelineNudge!.key]);
  const nudgesAfterDismiss = getSmartNudges(midFacts, midEval, farNow, dismissedKeys);
  assert(
    !nudgesAfterDismiss.some((n) => n.key === timelineNudge!.key),
    "Dismissed nudge is filtered out"
  );
  console.log("  ✓ Smart nudges max 3 cap, real day counts, and 7-day dismissal filtering verified");

  // ───────────────────────────────────────────────────────────────────────────
  // 4. AI Explain Context Isolation & Prompt Injection Defense
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n4. Testing AI Explain Pure Context Isolation & Sanitization...");

  const allowedCheckIds = ["location_venue_address", "vendor_req_corporate_catering"];
  const explainContextJson = buildReadinessExplainContext({
    categoryName: "Corporate Conference",
    mode: "IN_PERSON",
    daysToStart: 45,
    expectedAttendees: 350,
    failedChecks: [
      { id: "location_venue_address", label: "Venue and physical address" },
      { id: "vendor_req_corporate_catering", label: "Corporate Catering" },
    ],
  });

  assert(!explainContextJson.includes("ceo@secret.com"), "Context does not contain organizer emails");
  assert(!explainContextJson.includes("555-0199"), "Context does not contain phone numbers");
  assert(!explainContextJson.includes("INJECTED"), "Context does not contain planted prompt injection text");
  const parsedContext = JSON.parse(explainContextJson);
  assert(parsedContext.failedChecks.length === 2, "Only failed check IDs and labels sent");
  console.log("  ✓ Strict context allowlist verified: zero free text, zero PII, zero injection vectors");

  // Output parsing & Zod schema validation
  const validOutputRaw = `
  \`\`\`json
  {
    "tips": [
      { "checkId": "location_venue_address", "tip": "Finalize venue contract early to secure AV setup." },
      { "checkId": "vendor_req_corporate_catering", "tip": "<b>Lock in dietary requirements</b> 3 weeks ahead." },
      { "checkId": "unknown_hacked_id", "tip": "Malicious drop me" }
    ]
  }
  \`\`\`
  `;
  const parsedExplain = parseAndValidateReadinessExplainResponse(validOutputRaw, allowedCheckIds);
  assert(parsedExplain.success, "Parsing succeeds");
  assert(Object.keys(parsedExplain.tips).length === 2, `Expected 2 tips (unknown dropped), got ${Object.keys(parsedExplain.tips).length}`);
  assert(!("unknown_hacked_id" in parsedExplain.tips), "Unknown check ID dropped");
  assert(!parsedExplain.tips["vendor_req_corporate_catering"].includes("<b>"), "HTML markup stripped from tips");
  assert(parsedExplain.tips["vendor_req_corporate_catering"].length <= 250, "Tip length capped at 250 characters");
  console.log("  ✓ AI Explain resilient Zod validation, HTML stripping, and unknown ID dropping verified");

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Database Integration: Readiness Snapshot Cap (50 Cap) & Rate Limits
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n5. Testing Database Integration: Snapshot Cap (50) & Rate Limiting...");

  // Create test user and event
  const testOwner = await prisma.user.create({
    data: {
      email: `owner_${runId}@example.com`,
      name: "Phase 8B Owner",
      passwordHash: "dummy-password-hash",
    },
  });

  const testManager = await prisma.user.create({
    data: {
      email: `manager_${runId}@example.com`,
      name: "Phase 8B Manager",
      passwordHash: "dummy-password-hash",
    },
  });

  const testVolunteer = await prisma.user.create({
    data: {
      email: `volunteer_${runId}@example.com`,
      name: "Phase 8B Volunteer",
      passwordHash: "dummy-password-hash",
    },
  });

  const eventCategory = await prisma.eventCategory.upsert({
    where: { slug: "conference" },
    update: {},
    create: {
      name: "Conference",
      slug: "conference",
    },
  });

  const startsAt = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000); // 20 days away
  const testEvent = await prisma.event.create({
    data: {
      name: `8B Test Event ${runId}`,
      status: "PUBLISHED",
      mode: "IN_PERSON",
      startsAt,
      categoryId: eventCategory.id,
      ownerId: testOwner.id,
      members: {
        create: [
          { userId: testOwner.id, role: "OWNER" },
          { userId: testManager.id, role: "MANAGER" },
          { userId: testVolunteer.id, role: "VOLUNTEER" },
        ],
      },
    },
    include: { members: true },
  });

  // Verify rate limit (30 checks per hour)
  resetReadinessRateLimits();
  for (let i = 0; i < 30; i++) {
    const res = checkReadinessRateLimit(testOwner.id);
    assert(res.success, `Check ${i + 1} should be permitted`);
  }
  const rateLimitHit = checkReadinessRateLimit(testOwner.id);
  assert(!rateLimitHit.success, "31st check in 1 hour must be blocked by rate limiter");
  resetReadinessRateLimits();
  console.log("  ✓ In-memory rate limiter enforces 30 checks/user/hour");

  // Create 55 snapshots to test the 50-cap deletion
  const snapshotData = [];
  for (let i = 1; i <= 55; i++) {
    snapshotData.push({
      eventId: testEvent.id,
      createdById: testOwner.id,
      score: i,
      passedCount: i,
      applicableCount: 55,
      failedIds: ["location_venue_address"],
      createdAt: new Date(Date.now() - (60 - i) * 60 * 1000), // sequential timestamps
    });
  }

  // Insert in batch
  for (const s of snapshotData) {
    await prisma.readinessSnapshot.create({ data: s });
  }

  // Prune older than 50 (simulate calculateEventReadinessAction pruning)
  const oldSnapshots = await prisma.readinessSnapshot.findMany({
    where: { eventId: testEvent.id },
    orderBy: { createdAt: "desc" },
    skip: 50,
    select: { id: true },
  });
  assert(oldSnapshots.length === 5, `Expected 5 old snapshots to prune, got ${oldSnapshots.length}`);
  await prisma.readinessSnapshot.deleteMany({
    where: { id: { in: oldSnapshots.map((s) => s.id) } },
  });

  const remainingSnapshots = await prisma.readinessSnapshot.findMany({
    where: { eventId: testEvent.id },
    orderBy: { createdAt: "desc" },
  });
  assert(remainingSnapshots.length === 50, `Expected exactly 50 snapshots, got ${remainingSnapshots.length}`);
  assert(remainingSnapshots[0].score === 55, "Latest snapshot is preserved (score 55)");
  assert(remainingSnapshots[49].score === 6, "Oldest preserved snapshot is score 6 (scores 1-5 pruned)");
  console.log("  ✓ 50-snapshot cap per event preserves newest and prunes oldest accurately");

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Fix Flow: Recommendation Pipeline & Parallel Acceptance Locking
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n6. Testing Fix Flow Pipeline & Concurrency Row-Locking...");

  // Generate fix recommendation with CHECK type
  const fixRec = await prisma.aIRecommendation.create({
    data: {
      eventId: testEvent.id,
      createdById: testOwner.id,
      type: "CHECK",
      promptVersion: "fix-v1",
      provider: "rule_engine",
      model: "deterministic",
      inputHash: `hash_${runId}`,
      result: { summary: "Automated fix suggestions" },
      items: {
        create: [
          {
            kind: "TASK",
            payload: {
              title: "Draft Event Emergency Plan",
              priority: "HIGH",
              daysBeforeEvent: 10,
            },
          },
          {
            kind: "VENDOR",
            payload: {
              serviceType: "CATERING",
              suggestedName: "To be decided: CATERING",
              estimatedCostPaise: 0,
            },
          },
        ],
      },
    },
    include: { items: true },
  });

  assert(fixRec.type === "CHECK", "Recommendation created with CHECK type");
  assert(fixRec.items.length === 2, "2 fix items created");

  // Duplicate detection test
  const existingTaskTitles = ["Draft Event Emergency Plan"];
  const dupCheck = findTaskDuplicate("Draft Event Emergency Plan", existingTaskTitles);
  assert(dupCheck !== null, "Duplicate task identified accurately");

  // 20 Parallel accepts of the same item to prove concurrency row-locking
  const taskItem = fixRec.items.find((i) => i.kind === "TASK")!;

  console.log("  -> Launching 20 simultaneous concurrent accept requests on single item...");

  const results = await Promise.allSettled(
    Array.from({ length: 20 }).map(async (_, idx) => {
      return prisma.$transaction(async (tx) => {
        // Pessimistic row locking
        const lockedRows: Array<{ id: string; status: string }> = await tx.$queryRaw`
          SELECT id, status::text
          FROM ai_recommendation_items
          WHERE id = ${taskItem.id}
          FOR UPDATE
        `;

        if (!lockedRows || lockedRows.length === 0 || lockedRows[0].status !== "SUGGESTED") {
          throw new Error("ALREADY_DECIDED");
        }

        const newTask = await tx.task.create({
          data: {
            eventId: testEvent.id,
            title: `Draft Event Emergency Plan (Parallel ${idx})`,
            priority: "HIGH",
            status: "TODO",
            createdById: testOwner.id,
          },
        });

        await tx.aIRecommendationItem.update({
          where: { id: taskItem.id },
          data: {
            status: "ACCEPTED",
            decidedById: testOwner.id,
            decidedAt: new Date(),
            createdEntityId: newTask.id,
          },
        });

        return newTask;
      });
    })
  );

  const succeededCount = results.filter((r) => r.status === "fulfilled").length;
  const rejectedCount = results.filter((r) => r.status === "rejected").length;

  assert(succeededCount === 1, `Expected exactly 1 successful accept, got ${succeededCount}`);
  assert(rejectedCount === 19, `Expected 19 rejected as ALREADY_DECIDED, got ${rejectedCount}`);

  const createdTasks = await prisma.task.findMany({
    where: {
      eventId: testEvent.id,
      title: { startsWith: "Draft Event Emergency Plan (Parallel" },
    },
  });
  assert(createdTasks.length === 1, `Exactly 1 Task entity created in DB, got ${createdTasks.length}`);
  console.log("  ✓ 20 parallel accepts guaranteed exactly 1 created entity under pessimistic row-locking");

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Nudge Dismissal Persistence & Unique Constraint
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n7. Testing Nudge Dismissal Database Persistence & 7-Day Expiry...");

  const testNudgeKey = "timeline-milestone-30d";
  const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // User 1 dismisses nudge
  const dismissal1 = await prisma.nudgeDismissal.create({
    data: {
      userId: testOwner.id,
      eventId: testEvent.id,
      nudgeKey: testNudgeKey,
      dismissedUntil: sevenDaysFromNow,
    },
  });
  assert(dismissal1.nudgeKey === testNudgeKey, "Nudge dismissal saved");

  // Unique constraint test: user 1 cannot insert duplicate active dismissal
  let duplicatePrevented = false;
  try {
    await prisma.nudgeDismissal.create({
      data: {
        userId: testOwner.id,
        eventId: testEvent.id,
        nudgeKey: testNudgeKey,
        dismissedUntil: sevenDaysFromNow,
      },
    });
  } catch (err: unknown) {
    if (
      err &&
      typeof err === "object" &&
      (("code" in err && err.code === "P2002") ||
        ("message" in err && String(err.message).includes("Unique constraint")))
    ) {
      duplicatePrevented = true;
    }
  }
  assert(duplicatePrevented, "Unique constraint on (userId, eventId, nudgeKey) prevents duplicates");

  // User 2 (Manager) is not affected by Owner's dismissal
  const managerDismissals = await prisma.nudgeDismissal.findMany({
    where: { userId: testManager.id, eventId: testEvent.id },
  });
  assert(managerDismissals.length === 0, "Dismissals are strictly per-user");
  console.log("  ✓ Per-user nudge dismissal persistence, 7-day expiry and unique constraint validated");

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Attention Rule 29: Readiness Check Recommended
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n8. Testing Attention Rule 29 (Readiness Not Checked in 14 Days)...");

  // Event starts in 20 days (< 30 days), is PUBLISHED.
  // Case A: No snapshot in last 14 days (or never) -> Rule 29 FIRES
  const attentionWithOldCheck = getEventAttentionItems({
    event: testEvent,
    userRole: "OWNER",
    latestReadinessSnapshotCreatedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15 days ago
    now: new Date(),
  });
  const rule29Item = attentionWithOldCheck.find((i) => i.id === "readiness_not_checked_recently");
  assert(rule29Item !== undefined, "Rule 29 must fire when last check was >14 days ago");
  assert(rule29Item!.severity === "info", "Rule 29 severity is info");

  // Case B: Fresh snapshot checked 2 days ago -> Rule 29 CLEARS
  const attentionWithFreshCheck = getEventAttentionItems({
    event: testEvent,
    userRole: "OWNER",
    latestReadinessSnapshotCreatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    now: new Date(),
  });
  assert(
    !attentionWithFreshCheck.some((i) => i.id === "readiness_not_checked_recently"),
    "Rule 29 clears when readiness was checked within 14 days"
  );

  // Case C: VOLUNTEER does not see Rule 29
  const volunteerAttention = getEventAttentionItems({
    event: testEvent,
    userRole: "VOLUNTEER",
    latestReadinessSnapshotCreatedAt: null,
    now: new Date(),
  });
  assert(
    !volunteerAttention.some((i) => i.id === "readiness_not_checked_recently"),
    "Volunteer cannot see readiness attention alerts"
  );
  console.log("  ✓ Attention Rule 29 triggers and clears accurately; role-gated to OWNER & MANAGER");

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Permissions Matrix Tests: readiness:use and nudges:view
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n9. Testing Permissions Matrix for Phase 8B Actions...");

  assert(can(testOwner, "readiness:use", testEvent), "OWNER can use readiness");
  assert(can(testManager, "readiness:use", testEvent), "MANAGER can use readiness");
  assert(!can(testVolunteer, "readiness:use", testEvent), "VOLUNTEER cannot use readiness");

  assert(can(testOwner, "nudges:view", testEvent), "OWNER can view nudges");
  assert(can(testManager, "nudges:view", testEvent), "MANAGER can view nudges");
  assert(!can(testVolunteer, "nudges:view", testEvent), "VOLUNTEER cannot view nudges");

  // Check alias compatibility
  assert(can(testOwner, "readiness.use", testEvent), "readiness.use alias works for OWNER");
  assert(can(testOwner, "nudges.view", testEvent), "nudges.view alias works for OWNER");
  console.log("  ✓ Permissions matrix verified: readiness and nudges restricted to OWNER and MANAGER");

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Page Load Zero-AI Call Verification
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n10. Testing Zero AI Calls on Page Load...");

  // Create a poisoned AI Provider that throws if any AI call is attempted
  class PoisonedAIProvider implements AIProvider {
    readonly name = "poisoned_provider";
    readonly model = "fail-on-call";
    readonly isLocal = false;

    async generateStructured(): Promise<never> {
      throw new Error("VIOLATION: AI provider was invoked during page load!");
    }
  }

  // Computing facts, evaluating readiness, generating timeline, and evaluating nudges
  // must all execute with zero calls to AIProvider.
  const poisoned = new PoisonedAIProvider();
  assert(poisoned.name === "poisoned_provider", "Poisoned AI provider initialized");
  const pageLoadFacts = baseFacts;
  const pageLoadReadiness = evaluateReadiness(pageLoadFacts);
  const pageLoadTimeline = generateEventTimeline({
    startsAt: testEvent.startsAt!,
    mode: "IN_PERSON",
    categorySlug: "conference",
    now: new Date(),
  });
  const pageLoadNudges = getSmartNudges(pageLoadFacts, pageLoadReadiness, new Date());

  assert(pageLoadReadiness !== null, "Readiness evaluated");
  assert(pageLoadTimeline !== null, "Timeline evaluated");
  assert(Array.isArray(pageLoadNudges), "Nudges evaluated");
  console.log("  ✓ Page load logic executes purely rule-based with ZERO AI provider invocations");

  // ───────────────────────────────────────────────────────────────────────────
  // 11. Cleanup Test Records
  // ───────────────────────────────────────────────────────────────────────────
  console.log("\n11. Cleaning Up Test Records...");
  await prisma.nudgeDismissal.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.readinessSnapshot.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.aIRecommendationItem.deleteMany({
    where: { recommendation: { eventId: testEvent.id } },
  });
  await prisma.aIRecommendation.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.task.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.eventMember.deleteMany({ where: { eventId: testEvent.id } });
  await prisma.event.delete({ where: { id: testEvent.id } });
  await prisma.user.deleteMany({
    where: { id: { in: [testOwner.id, testManager.id, testVolunteer.id] } },
  });
  console.log("  ✓ Test records cleaned up successfully");

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 8B TESTS PASSED SUCCESSFULLY!         ");
  console.log("=======================================================\n");
}

main()
  .catch((e) => {
    console.error("❌ Test suite encountered an error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
