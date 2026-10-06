import { prisma } from "../src/lib/db";
import { can } from "../src/lib/permissions";
import {
  scheduleItemCreateSchema,
  checkScheduleBounds,
  groupScheduleItemsByDay,
} from "../src/features/schedule/schemas";
import {
  buildCalendarItems,
  generateMonthGrid,
  type EventWithCalendarRelations,
} from "../src/features/calendar/calendar-utils";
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

async function runPhase3bTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 3B TEST SUITE: CALENDAR & EVENT SCHEDULE");
  console.log("=======================================================\n");

  const now = new Date("2026-10-06T12:00:00Z");

  // ---------------------------------------------------------
  // 1. UNIT TESTS: Schedule Item Validation (end before start fails)
  // ---------------------------------------------------------
  console.log("1. Testing Schedule Item Validation Schema...");

  const validData = {
    eventId: "evt-123",
    title: "Opening Keynote",
    startsAt: "2026-10-15T09:00:00Z",
    endsAt: "2026-10-15T10:30:00Z",
    location: "Auditorium A",
    speaker: "Jane Doe",
    sortOrder: 1,
  };
  const validRes = scheduleItemCreateSchema.safeParse(validData);
  assert(validRes.success === true, "Valid schedule item passes validation");

  const invalidEndBeforeStart = {
    ...validData,
    startsAt: "2026-10-15T11:00:00Z",
    endsAt: "2026-10-15T09:00:00Z", // end before start!
  };
  const invalidRes = scheduleItemCreateSchema.safeParse(invalidEndBeforeStart);
  assert(invalidRes.success === false, "End time before start time fails validation");
  if (!invalidRes.success) {
    assert(
      invalidRes.error.issues[0]?.message === "End time must be after start time",
      "Correct validation error returned for end time before start time"
    );
  }

  const equalTimes = {
    ...validData,
    startsAt: "2026-10-15T09:00:00Z",
    endsAt: "2026-10-15T09:00:00Z",
  };
  const equalRes = scheduleItemCreateSchema.safeParse(equalTimes);
  assert(equalRes.success === false, "End time equal to start time fails validation");

  const missingTitle = {
    ...validData,
    title: "   ",
  };
  const missingTitleRes = scheduleItemCreateSchema.safeParse(missingTitle);
  assert(missingTitleRes.success === false, "Empty title fails validation");

  const noEndTime = {
    eventId: "evt-123",
    title: "Closing Ceremony",
    startsAt: "2026-10-15T17:00:00Z",
  };
  const noEndRes = scheduleItemCreateSchema.safeParse(noEndTime);
  assert(noEndRes.success === true, "Schedule item without end time is valid");

  // ---------------------------------------------------------
  // 2. UNIT TESTS: Outside-Event-Range Warning Logic
  // ---------------------------------------------------------
  console.log("\n2. Testing Outside-Event-Range Warning Logic...");

  const eventStart = "2026-10-15T08:00:00Z";
  const eventEnd = "2026-10-17T20:00:00Z";

  // Within range
  const inside = checkScheduleBounds(
    "2026-10-16T10:00:00Z",
    "2026-10-16T12:00:00Z",
    eventStart,
    eventEnd
  );
  assert(inside.isOutside === false, "Item completely within event range returns isOutside=false");

  // Starts before event
  const early = checkScheduleBounds(
    "2026-10-14T10:00:00Z",
    "2026-10-15T10:00:00Z",
    eventStart,
    eventEnd
  );
  assert(early.isOutside === true, "Item starting before event start returns isOutside=true");
  assert(Boolean(early.warning?.includes("starts before")), "Correct warning message for early start");

  // Ends after event
  const late = checkScheduleBounds(
    "2026-10-17T18:00:00Z",
    "2026-10-18T10:00:00Z",
    eventStart,
    eventEnd
  );
  assert(late.isOutside === true, "Item ending after event end returns isOutside=true");
  assert(Boolean(late.warning?.includes("extends past")), "Correct warning message for late end");

  // Event without start date
  const noEvtStart = checkScheduleBounds("2026-10-16T10:00:00Z", null, null, null);
  assert(noEvtStart.isOutside === false, "Event with no scheduled start date returns isOutside=false");

  // ---------------------------------------------------------
  // 3. UNIT TESTS: Grouping Schedule Items by Day
  // ---------------------------------------------------------
  console.log("\n3. Testing Grouping Schedule Items by Day...");

  const emptyGrouped = groupScheduleItemsByDay([]);
  assert(emptyGrouped.length === 0, "groupScheduleItemsByDay([]) returns empty array");

  const unorganizedItems = [
    { id: "s3", title: "Day 2 Afternoon Workshop", startsAt: "2026-10-16T14:00:00Z", sortOrder: 0 },
    { id: "s1", title: "Day 1 Morning Keynote", startsAt: "2026-10-15T09:00:00Z", sortOrder: 0 },
    { id: "s4", title: "Day 2 Morning Breakfast", startsAt: "2026-10-16T08:00:00Z", sortOrder: 0 },
    { id: "s2", title: "Day 1 Evening Networking", startsAt: "2026-10-15T18:00:00Z", sortOrder: 0 },
  ];

  const grouped = groupScheduleItemsByDay(unorganizedItems);
  assert(grouped.length === 2, "Items grouped into exactly 2 calendar days");
  assert(grouped[0].dateKey === "2026-10-15", "First group is 2026-10-15");
  assert(grouped[0].items.length === 2, "First day has 2 items");
  assert(grouped[0].items[0].id === "s1", "Day 1 items sorted chronologically (s1 before s2)");
  assert(grouped[0].items[1].id === "s2", "Day 1 item s2 follows s1");

  assert(grouped[1].dateKey === "2026-10-16", "Second group is 2026-10-16");
  assert(grouped[1].items[0].id === "s4", "Day 2 breakfast (08:00) sorted before workshop (14:00)");

  // ---------------------------------------------------------
  // 4. UNIT TESTS: Role-based Schedule Permissions via can()
  // ---------------------------------------------------------
  console.log("\n4. Testing Role-based Schedule Permissions via can()...");

  const owner = { id: "u-owner", globalRole: "USER" };
  const manager = { id: "u-mgr", globalRole: "USER" };
  const volunteer = { id: "u-vol", globalRole: "USER" };
  const finance = { id: "u-fin", globalRole: "USER" };
  const guestMgr = { id: "u-gm", globalRole: "USER" };
  const outsider = { id: "u-out", globalRole: "USER" };

  const eventRes = {
    id: "evt-permissions",
    ownerId: "u-owner",
    members: [
      { userId: "u-owner", role: "OWNER" },
      { userId: "u-mgr", role: "MANAGER" },
      { userId: "u-vol", role: "VOLUNTEER" },
      { userId: "u-fin", role: "FINANCE" },
      { userId: "u-gm", role: "GUEST_MANAGER" },
    ],
  };

  // OWNER & MANAGER
  assert(can(owner, "schedule:create", eventRes) === true, "OWNER can create schedule items");
  assert(can(owner, "schedule:read", eventRes) === true, "OWNER can read schedule items");
  assert(can(owner, "schedule:update", eventRes) === true, "OWNER can update schedule items");
  assert(can(owner, "schedule:delete", eventRes) === true, "OWNER can delete schedule items");

  assert(can(manager, "schedule:create", eventRes) === true, "MANAGER can create schedule items");
  assert(can(manager, "schedule:read", eventRes) === true, "MANAGER can read schedule items");
  assert(can(manager, "schedule:update", eventRes) === true, "MANAGER can update schedule items");
  assert(can(manager, "schedule:delete", eventRes) === true, "MANAGER can delete schedule items");

  // OTHER MEMBERS (view only)
  assert(can(volunteer, "schedule:read", eventRes) === true, "VOLUNTEER can view schedule items");
  assert(can(volunteer, "schedule:create", eventRes) === false, "VOLUNTEER cannot create schedule items");
  assert(can(volunteer, "schedule:update", eventRes) === false, "VOLUNTEER cannot update schedule items");
  assert(can(volunteer, "schedule:delete", eventRes) === false, "VOLUNTEER cannot delete schedule items");

  assert(can(finance, "schedule:read", eventRes) === true, "FINANCE can view schedule items");
  assert(can(finance, "schedule:create", eventRes) === false, "FINANCE cannot edit schedule items");

  assert(can(guestMgr, "schedule:read", eventRes) === true, "GUEST_MANAGER can view schedule items");
  assert(can(guestMgr, "schedule:create", eventRes) === false, "GUEST_MANAGER cannot edit schedule items");

  // NON-MEMBER
  assert(can(outsider, "schedule:read", eventRes) === false, "Non-member CANNOT read schedule items");
  assert(can(outsider, "schedule:create", eventRes) === false, "Non-member CANNOT create schedule items");

  // ---------------------------------------------------------
  // 5. UNIT TESTS: Calendar Data Builder Isolation & Overdue Logic
  // ---------------------------------------------------------
  console.log("\n5. Testing Calendar Data Builder Isolation & Overdue Logic...");

  const userEvents: EventWithCalendarRelations[] = [
    {
      id: "evt-user-1",
      name: "User Event Alpha",
      status: "PUBLISHED",
      startsAt: "2026-10-20T10:00:00Z",
      userRole: "OWNER",
      tasks: [
        {
          id: "task-overdue-1",
          title: "Sign venue agreement",
          status: "TODO",
          deadline: "2026-10-01T12:00:00Z", // past -> overdue!
        },
        {
          id: "task-done-past",
          title: "Review speaker list",
          status: "COMPLETED",
          deadline: "2026-10-01T12:00:00Z", // past but completed -> NOT overdue!
        },
        {
          id: "task-future",
          title: "Setup stage lights",
          status: "TODO",
          deadline: "2026-10-18T12:00:00Z", // future -> NOT overdue
        },
      ],
      scheduleItems: [
        {
          id: "sched-1",
          title: "Registration & Coffee",
          startsAt: "2026-10-20T08:00:00Z",
          endsAt: "2026-10-20T09:00:00Z",
          location: "Main Foyer",
        },
      ],
    },
  ];

  const calItems = buildCalendarItems(userEvents, now);
  assert(calItems.length === 5, "Calendar items built correctly (1 event + 3 tasks + 1 schedule)");

  // Check event item
  const evtItem = calItems.find((i) => i.type === "EVENT");
  assert(Boolean(evtItem), "Event item present in calendar");
  assert(evtItem?.href === "/dashboard/events/evt-user-1", "Event link routes to event workspace");

  // Check overdue task item
  const overdueTaskItem = calItems.find((i) => i.id === "task-task-overdue-1");
  assert(overdueTaskItem?.isOverdue === true, "Uncompleted past task is marked isOverdue=true");
  assert(overdueTaskItem?.href === "/dashboard/events/evt-user-1/tasks", "Task routes to tasks tab");

  // Check completed past task
  const doneTaskItem = calItems.find((i) => i.id === "task-task-done-past");
  assert(doneTaskItem?.isOverdue === false, "Completed past task is NOT marked overdue");

  // Check schedule item
  const schedItem = calItems.find((i) => i.type === "SCHEDULE");
  assert(Boolean(schedItem), "Schedule item present in calendar");
  assert(schedItem?.location === "Main Foyer", "Schedule location preserved");
  assert(schedItem?.href === "/dashboard/events/evt-user-1/schedule", "Schedule item routes to schedule tab");

  // ---------------------------------------------------------
  // 6. UNIT TESTS: Month Boundary & Leap Year Grid Generation
  // ---------------------------------------------------------
  console.log("\n6. Testing Month Boundary Cases & Leap Year Grid Generation...");

  // Case A: Leap Year February (Feb 2024 has 29 days)
  const feb2024 = generateMonthGrid(2024, 1, new Date("2024-02-15T00:00:00Z"));
  const feb29_2024 = feb2024.find((c) => c.dateKey === "2024-02-29");
  assert(Boolean(feb29_2024), "Feb 2024 (Leap Year) includes Feb 29");
  assert(feb29_2024?.isCurrentMonth === true, "Feb 29 is marked isCurrentMonth=true");

  // Case B: Non-Leap Year February (Feb 2025 has 28 days)
  const feb2025 = generateMonthGrid(2025, 1, new Date("2025-02-15T00:00:00Z"));
  const feb28_2025 = feb2025.find((c) => c.dateKey === "2025-02-28");
  const feb29_2025_current = feb2025.find(
    (c) => c.monthIndex === 1 && c.dayNumber === 29 && c.isCurrentMonth
  );
  assert(Boolean(feb28_2025), "Feb 2025 includes Feb 28");
  assert(!feb29_2025_current, "Feb 2025 (Non-leap year) does NOT include Feb 29");

  // Case C: Leap Year February 2028 (29 days)
  const feb2028 = generateMonthGrid(2028, 1, new Date("2028-02-15T00:00:00Z"));
  const feb29_2028 = feb2028.find((c) => c.dateKey === "2028-02-29");
  assert(Boolean(feb29_2028), "Feb 2028 (Leap Year) includes Feb 29");

  // Case D: Month starting on Sunday (Nov 2026 starts on Sunday Nov 1)
  const nov2026 = generateMonthGrid(2026, 10, new Date("2026-11-05T00:00:00Z"));
  assert(
    nov2026[0].dayNumber === 1 && nov2026[0].isCurrentMonth === true,
    "Month starting on Sunday (Nov 2026) has Nov 1 at grid index 0 (no padding)"
  );

  // Case E: Grid size is always 35 or 42 (exact 7-day multiples)
  assert(
    nov2026.length === 35 || nov2026.length === 42,
    `Grid length is exactly 35 or 42 cells (got ${nov2026.length})`
  );
  assert(
    feb2024.length === 35 || feb2024.length === 42,
    `Feb 2024 grid length is exactly 35 or 42 cells (got ${feb2024.length})`
  );

  // ---------------------------------------------------------
  // 7. UNIT TESTS: Attention Rule 7 (Schedule Items for Published Event)
  // ---------------------------------------------------------
  console.log("\n7. Testing Attention Rule 7 for Schedule Items...");

  const publishedSoonEvent = {
    id: "evt-pub-soon",
    status: "PUBLISHED",
    startsAt: new Date("2026-10-25T12:00:00Z"), // 19 days from now (< 30 days)
    venueName: "Metro Center",
    description: "Annual Summit",
  };

  // Fires when 0 schedule items
  let attentionList = getEventAttentionItems(publishedSoonEvent, [], [], now);
  assert(
    attentionList.some((i) => i.id === "no_schedule"),
    "Rule 7 fires: Published event starting in < 30 days with 0 schedule items is flagged"
  );

  // Clears when schedule item is added
  attentionList = getEventAttentionItems(
    publishedSoonEvent,
    [],
    [{ id: "s-item-1" }],
    now
  );
  assert(
    !attentionList.some((i) => i.id === "no_schedule"),
    "Rule 7 clears: Adding a schedule item clears the no_schedule flag"
  );

  // Does not fire for DRAFT event
  const draftSoonEvent = {
    ...publishedSoonEvent,
    status: "DRAFT",
  };
  attentionList = getEventAttentionItems(draftSoonEvent, [], [], now);
  assert(
    !attentionList.some((i) => i.id === "no_schedule"),
    "Rule 7 does not fire for DRAFT event"
  );

  // Does not fire if event starts in >= 30 days
  const publishedFarEvent = {
    ...publishedSoonEvent,
    startsAt: new Date("2026-12-01T12:00:00Z"), // 56 days away (> 30 days)
  };
  attentionList = getEventAttentionItems(publishedFarEvent, [], [], now);
  assert(
    !attentionList.some((i) => i.id === "no_schedule"),
    "Rule 7 does not fire if event starts in >= 30 days"
  );

  // ---------------------------------------------------------
  // 8. DATABASE INTEGRATION TESTS: Schedule Item CRUD & Audit Logging
  // ---------------------------------------------------------
  console.log("\n8. Testing Database Integration: Schedule Item CRUD & Audit Logging...");

  const hash = await bcrypt.hash("Password123!", 10);

  const dbOwner = await prisma.user.upsert({
    where: { email: "owner_phase3b@test.com" },
    update: {},
    create: {
      email: "owner_phase3b@test.com",
      passwordHash: hash,
      name: "Owner 3B",
    },
  });

  const category = await prisma.eventCategory.findFirst({
    where: { isSystem: true },
  });
  if (!category) {
    throw new Error("System category required for test");
  }

  const dbEvent = await prisma.event.create({
    data: {
      name: "Phase 3B Integration Event",
      categoryId: category.id,
      ownerId: dbOwner.id,
      status: "PUBLISHED",
      startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
      venueName: "Silicon Hall",
      members: {
        create: [{ userId: dbOwner.id, role: "OWNER" }],
      },
    },
  });

  // Create Schedule Item
  const dbItem = await prisma.scheduleItem.create({
    data: {
      eventId: dbEvent.id,
      title: "Keynote Address: Scaling Systems",
      description: "Architecture deep-dive",
      startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000 + 3600000),
      endsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000 + 7200000),
      location: "Room 101",
      speaker: "Alice Smith",
      createdById: dbOwner.id,
      sortOrder: 1,
    },
  });

  assert(dbItem.title === "Keynote Address: Scaling Systems", "Schedule item created in DB");
  assert(dbItem.location === "Room 101", "Schedule item location persisted");

  // Update Schedule Item
  const updatedDbItem = await prisma.scheduleItem.update({
    where: { id: dbItem.id },
    data: {
      title: "Updated Keynote Address: Next-Gen Systems",
    },
  });
  assert(
    updatedDbItem.title === "Updated Keynote Address: Next-Gen Systems",
    "Schedule item updated in DB"
  );

  // Delete Schedule Item & Audit Log
  await prisma.scheduleItem.delete({
    where: { id: dbItem.id },
  });

  await logAuditEvent({
    userId: dbOwner.id,
    action: "SCHEDULE_ITEM_DELETED",
    entityType: "SCHEDULE_ITEM",
    entityId: dbItem.id,
    metadata: {
      eventId: dbEvent.id,
      title: updatedDbItem.title,
    },
  });

  const auditEntry = await prisma.auditLog.findFirst({
    where: {
      action: "SCHEDULE_ITEM_DELETED",
      entityId: dbItem.id,
    },
  });

  assert(auditEntry !== null, "AuditLog entry created for SCHEDULE_ITEM_DELETED");
  assert(auditEntry?.entityType === "SCHEDULE_ITEM", "AuditLog entityType is SCHEDULE_ITEM");
  assert(
    (auditEntry?.metadata as Record<string, unknown>)?.title ===
      "Updated Keynote Address: Next-Gen Systems",
    "AuditLog metadata contains schedule title"
  );

  // Clean up
  await prisma.event.delete({
    where: { id: dbEvent.id },
  });

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 3B TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("=======================================================\n");
}

runPhase3bTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
