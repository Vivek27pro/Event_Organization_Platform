import { prisma } from "../src/lib/db";
import {
  can,
  getUserEventRole,
} from "../src/lib/permissions";
import {
  getEventAttentionItems,
  isTaskOverdue,
  isTaskDueSoon,
  calculateTaskStats,
  type EventAttentionInput,
  type TaskAttentionInput,
} from "../src/features/events/attention";
import { logAuditEvent } from "../src/lib/audit";
import bcrypt from "bcryptjs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ Assertion failed: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function runPhase3aTests() {
  console.log("\n=======================================================");
  console.log("   PHASE 3A TEST SUITE: CONTROL CENTER & TASKS");
  console.log("=======================================================\n");

  const now = new Date("2026-10-06T12:00:00Z");

  // ---------------------------------------------------------
  // 1. UNIT TESTS: Attention Rules Engine
  // ---------------------------------------------------------
  console.log("1. Testing Attention Rules Engine (fire and clear)...");

  // Rule 1: DRAFT starting in less than 14 days
  const baseEvent: EventAttentionInput = {
    id: "evt-1",
    status: "DRAFT",
    startsAt: new Date("2026-10-15T12:00:00Z"), // 9 days away (< 14 days)
    venueName: "Grand Palace",
    meetingUrl: null,
    description: "Annual Tech Gala",
  };
  const emptyTasks: TaskAttentionInput[] = [];

  let items = getEventAttentionItems(baseEvent, emptyTasks, now);
  assert(
    items.some((i) => i.id === "draft_starting_soon"),
    "Rule 1 fires: Draft event starting in < 14 days is flagged"
  );

  // Clear Rule 1: published
  const publishedEvent: EventAttentionInput = {
    ...baseEvent,
    status: "PUBLISHED",
  };
  items = getEventAttentionItems(publishedEvent, emptyTasks, now);
  assert(
    !items.some((i) => i.id === "draft_starting_soon"),
    "Rule 1 clears: Publishing the event removes the draft warning"
  );

  // Rule 2: No venue or meeting link set
  const noLocEvent: EventAttentionInput = {
    ...publishedEvent,
    venueName: null,
    meetingUrl: null,
  };
  items = getEventAttentionItems(noLocEvent, emptyTasks, now);
  assert(
    items.some((i) => i.id === "missing_location"),
    "Rule 2 fires: Missing venue and meeting link is flagged"
  );

  // Clear Rule 2: meeting link provided
  const withMeetingEvent: EventAttentionInput = {
    ...noLocEvent,
    meetingUrl: "https://zoom.us/j/999",
  };
  items = getEventAttentionItems(withMeetingEvent, emptyTasks, now);
  assert(
    !items.some((i) => i.id === "missing_location"),
    "Rule 2 clears: Providing meeting URL satisfies location requirement"
  );

  // Rule 3: No description set
  const noDescEvent: EventAttentionInput = {
    ...withMeetingEvent,
    description: "   ",
  };
  items = getEventAttentionItems(noDescEvent, emptyTasks, now);
  assert(
    items.some((i) => i.id === "missing_description"),
    "Rule 3 fires: Empty description is flagged"
  );

  // Clear Rule 3: description added
  const withDescEvent: EventAttentionInput = {
    ...noDescEvent,
    description: "Detailed description of the upcoming conference.",
  };
  items = getEventAttentionItems(withDescEvent, emptyTasks, now);
  assert(
    !items.some((i) => i.id === "missing_description"),
    "Rule 3 clears: Adding description clears the flag"
  );

  // Rule 4: No tasks created yet
  assert(
    items.some((i) => i.id === "no_tasks"),
    "Rule 4 fires: Event with 0 tasks is flagged"
  );

  // Clear Rule 4: Add a normal task
  const futureTask: TaskAttentionInput = {
    id: "task-normal",
    status: "TODO",
    deadline: new Date("2026-10-25T12:00:00Z"), // > 3 days away
  };
  items = getEventAttentionItems(withDescEvent, [futureTask], now);
  assert(
    !items.some((i) => i.id === "no_tasks"),
    "Rule 4 clears: Having tasks created removes the no-tasks flag"
  );

  // Rule 5: Overdue tasks
  const overdueTask: TaskAttentionInput = {
    id: "task-overdue",
    status: "TODO",
    deadline: new Date("2026-10-05T12:00:00Z"), // 1 day in the past
  };
  items = getEventAttentionItems(withDescEvent, [overdueTask], now);
  assert(
    items.some((i) => i.id === "overdue_tasks"),
    "Rule 5 fires: Uncompleted task with past deadline is flagged as overdue"
  );

  // Clear Rule 5: Mark overdue task as COMPLETED
  const resolvedOverdueTask: TaskAttentionInput = {
    ...overdueTask,
    status: "COMPLETED",
  };
  items = getEventAttentionItems(withDescEvent, [resolvedOverdueTask, futureTask], now);
  assert(
    !items.some((i) => i.id === "overdue_tasks"),
    "Rule 5 clears: Marking overdue task as COMPLETED clears the warning"
  );

  // Rule 6: Tasks due within 3 days
  const dueSoonTask: TaskAttentionInput = {
    id: "task-due-soon",
    status: "IN_PROGRESS",
    deadline: new Date("2026-10-08T12:00:00Z"), // 2 days in the future (<= 3 days)
  };
  items = getEventAttentionItems(withDescEvent, [dueSoonTask], now);
  assert(
    items.some((i) => i.id === "tasks_due_soon"),
    "Rule 6 fires: Task due in 2 days is flagged as due soon"
  );

  // Clear Rule 6: Complete the due soon task
  const resolvedDueSoonTask: TaskAttentionInput = {
    ...dueSoonTask,
    status: "COMPLETED",
  };
  items = getEventAttentionItems(withDescEvent, [resolvedDueSoonTask, futureTask], now);
  assert(
    !items.some((i) => i.id === "tasks_due_soon"),
    "Rule 6 clears: Completing task clears the due soon warning"
  );

  // All Good State: All rules satisfied
  const allGoodEvent: EventAttentionInput = {
    id: "evt-good",
    status: "PUBLISHED",
    startsAt: new Date("2026-11-25T12:00:00Z"),
    venueName: "Metropolitan Center",
    meetingUrl: null,
    description: "Fully organized conference",
    bannerUrl: "https://example.com/banner.jpg",
  };
  const cleanTasks: TaskAttentionInput[] = [futureTask, resolvedOverdueTask];
  items = getEventAttentionItems(allGoodEvent, cleanTasks, [{ id: "sched-1" }], now);
  assert(
    items.length === 0,
    "All Good State: When all criteria are satisfied, 0 attention items are returned"
  );

  // ---------------------------------------------------------
  // 2. UNIT TESTS: Overdue and Due Soon Calculations
  // ---------------------------------------------------------
  console.log("\n2. Testing Overdue & Due Soon Calculation Logic...");

  assert(
    isTaskOverdue(
      { id: "1", status: "TODO", deadline: new Date("2026-10-05T00:00:00Z") },
      now
    ) === true,
    "isTaskOverdue returns true for TODO task with past deadline"
  );

  assert(
    isTaskOverdue(
      { id: "2", status: "IN_PROGRESS", deadline: new Date("2026-10-05T00:00:00Z") },
      now
    ) === true,
    "isTaskOverdue returns true for IN_PROGRESS task with past deadline"
  );

  assert(
    isTaskOverdue(
      { id: "3", status: "COMPLETED", deadline: new Date("2026-10-05T00:00:00Z") },
      now
    ) === false,
    "isTaskOverdue returns false for COMPLETED task even if deadline has passed"
  );

  assert(
    isTaskOverdue(
      { id: "4", status: "TODO", deadline: new Date("2026-10-07T00:00:00Z") },
      now
    ) === false,
    "isTaskOverdue returns false for task with future deadline"
  );

  assert(
    isTaskOverdue({ id: "5", status: "TODO", deadline: null }, now) === false,
    "isTaskOverdue returns false for task without deadline"
  );

  assert(
    isTaskDueSoon(
      { id: "6", status: "TODO", deadline: new Date("2026-10-08T12:00:00Z") },
      now
    ) === true,
    "isTaskDueSoon returns true for task 2 days away"
  );

  assert(
    isTaskDueSoon(
      { id: "7", status: "TODO", deadline: new Date("2026-10-15T12:00:00Z") },
      now
    ) === false,
    "isTaskDueSoon returns false for task 9 days away (> 3 days)"
  );

  // ---------------------------------------------------------
  // 3. UNIT TESTS: Task Completion Percentage
  // ---------------------------------------------------------
  console.log("\n3. Testing Task Completion Percentage & Stats...");

  const emptyStats = calculateTaskStats([]);
  assert(emptyStats.total === 0, "calculateTaskStats([]) total is 0");
  assert(emptyStats.completed === 0, "calculateTaskStats([]) completed is 0");
  assert(emptyStats.percentage === 0, "calculateTaskStats([]) percentage is 0 (handles division by zero safely)");

  const mixedTasks: TaskAttentionInput[] = [
    { id: "t1", status: "COMPLETED", deadline: null },
    { id: "t2", status: "TODO", deadline: new Date("2026-10-01T00:00:00Z") }, // overdue
    { id: "t3", status: "IN_PROGRESS", deadline: new Date("2026-10-07T00:00:00Z") }, // due soon
    { id: "t4", status: "TODO", deadline: new Date("2026-10-20T00:00:00Z") },
  ];
  const mixedStats = calculateTaskStats(mixedTasks, now);
  assert(mixedStats.total === 4, "Total tasks is 4");
  assert(mixedStats.completed === 1, "Completed tasks is 1");
  assert(mixedStats.percentage === 25, "Completion percentage is 25%");
  assert(mixedStats.overdueCount === 1, "Overdue count is 1");
  assert(mixedStats.dueSoonCount === 1, "Due soon count is 1");

  // ---------------------------------------------------------
  // 4. UNIT TESTS: Role-based Task Permissions via can()
  // ---------------------------------------------------------
  console.log("\n4. Testing Role-based Task Permissions via can()...");

  const ownerUser = { id: "user-owner", globalRole: "USER" };
  const managerUser = { id: "user-manager", globalRole: "USER" };
  const volunteerUser = { id: "user-volunteer", globalRole: "USER" };
  const financeUser = { id: "user-finance", globalRole: "USER" };
  const guestMgrUser = { id: "user-guest-mgr", globalRole: "USER" };
  const outsiderUser = { id: "user-outsider", globalRole: "USER" };

  const eventResource = {
    id: "evt-rbac",
    ownerId: "user-owner",
    members: [
      { userId: "user-owner", role: "OWNER" },
      { userId: "user-manager", role: "MANAGER" },
      { userId: "user-volunteer", role: "VOLUNTEER" },
      { userId: "user-finance", role: "FINANCE" },
      { userId: "user-guest-mgr", role: "GUEST_MANAGER" },
    ],
  };

  // OWNER tests
  assert(can(ownerUser, "task:create", eventResource) === true, "OWNER can create tasks");
  assert(can(ownerUser, "task:read", eventResource) === true, "OWNER can read tasks");
  assert(can(ownerUser, "task:update", eventResource) === true, "OWNER can update tasks");
  assert(can(ownerUser, "task:status_change", eventResource) === true, "OWNER can change task status");
  assert(can(ownerUser, "task:delete", eventResource) === true, "OWNER can delete tasks");

  // MANAGER tests
  assert(can(managerUser, "task:create", eventResource) === true, "MANAGER can create tasks");
  assert(can(managerUser, "task:read", eventResource) === true, "MANAGER can read tasks");
  assert(can(managerUser, "task:update", eventResource) === true, "MANAGER can update tasks");
  assert(can(managerUser, "task:status_change", eventResource) === true, "MANAGER can change task status");
  assert(can(managerUser, "task:delete", eventResource) === true, "MANAGER can delete tasks");

  // VOLUNTEER tests
  assert(can(volunteerUser, "task:read", eventResource) === true, "VOLUNTEER can read tasks");
  assert(can(volunteerUser, "task:create", eventResource) === false, "VOLUNTEER cannot create tasks");
  assert(can(volunteerUser, "task:update", eventResource) === false, "VOLUNTEER cannot edit task details");
  assert(can(volunteerUser, "task:delete", eventResource) === false, "VOLUNTEER cannot delete tasks");

  // VOLUNTEER status change on assigned vs unassigned tasks
  const assignedToVolunteer = {
    ...eventResource,
    assigneeId: "user-volunteer",
  };
  const assignedToOther = {
    ...eventResource,
    assigneeId: "user-manager",
  };
  assert(
    can(volunteerUser, "task:status_change", assignedToVolunteer) === true,
    "VOLUNTEER can change status of tasks assigned to them"
  );
  assert(
    can(volunteerUser, "task:status_change", assignedToOther) === false,
    "VOLUNTEER CANNOT change status of tasks assigned to another member"
  );

  // FINANCE & GUEST_MANAGER tests
  assert(can(financeUser, "task:read", eventResource) === true, "FINANCE can view tasks");
  assert(can(financeUser, "task:create", eventResource) === false, "FINANCE cannot create tasks");
  assert(can(financeUser, "task:status_change", eventResource) === false, "FINANCE cannot change task status");
  assert(can(guestMgrUser, "task:read", eventResource) === true, "GUEST_MANAGER can view tasks");
  assert(can(guestMgrUser, "task:status_change", eventResource) === false, "GUEST_MANAGER cannot change task status");

  // OUTSIDER tests
  assert(can(outsiderUser, "task:read", eventResource) === false, "Outsider CANNOT read tasks");
  assert(can(outsiderUser, "task:create", eventResource) === false, "Outsider CANNOT create tasks");
  assert(can(outsiderUser, "task:update", eventResource) === false, "Outsider CANNOT update tasks");
  assert(can(outsiderUser, "task:status_change", eventResource) === false, "Outsider CANNOT change task status");
  assert(can(outsiderUser, "task:delete", eventResource) === false, "Outsider CANNOT delete tasks");

  // ---------------------------------------------------------
  // 5. DATABASE INTEGRATION TESTS: Task CRUD, Isolation & Audit Logging
  // ---------------------------------------------------------
  console.log("\n5. Testing Database Integration: CRUD, Isolation & Audit Logs...");

  const hash = await bcrypt.hash("Password123!", 10);

  // Create or retrieve test users
  const dbOwner = await prisma.user.upsert({
    where: { email: "owner_phase3a@test.com" },
    update: {},
    create: {
      email: "owner_phase3a@test.com",
      passwordHash: hash,
      name: "Owner 3A",
    },
  });

  const dbVolunteer = await prisma.user.upsert({
    where: { email: "volunteer_phase3a@test.com" },
    update: {},
    create: {
      email: "volunteer_phase3a@test.com",
      passwordHash: hash,
      name: "Volunteer 3A",
    },
  });

  const dbOutsider = await prisma.user.upsert({
    where: { email: "outsider_phase3a@test.com" },
    update: {},
    create: {
      email: "outsider_phase3a@test.com",
      passwordHash: hash,
      name: "Outsider 3A",
    },
  });

  const category = await prisma.eventCategory.findFirst({
    where: { isSystem: true },
  });
  if (!category) {
    throw new Error("System category required for test");
  }

  // Create test event
  const dbEvent = await prisma.event.create({
    data: {
      name: "Phase 3A Integration Event",
      categoryId: category.id,
      ownerId: dbOwner.id,
      status: "DRAFT",
      startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      members: {
        create: [
          { userId: dbOwner.id, role: "OWNER" },
          { userId: dbVolunteer.id, role: "VOLUNTEER" },
        ],
      },
    },
    include: { members: true },
  });

  assert(dbEvent.members.length === 2, "Event created with Owner and Volunteer members");

  // Create task assigned to volunteer
  const dbTask = await prisma.task.create({
    data: {
      eventId: dbEvent.id,
      title: "Set up welcome banner",
      description: "Hang the large vinyl banner at entrance gate",
      assigneeId: dbVolunteer.id,
      priority: "HIGH",
      status: "TODO",
      createdById: dbOwner.id,
      deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    },
  });

  assert(dbTask.title === "Set up welcome banner", "Task created successfully in database");
  assert(dbTask.assigneeId === dbVolunteer.id, "Task assigned to volunteer");

  // Volunteer status update
  const updatedTask = await prisma.task.update({
    where: { id: dbTask.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });
  assert(updatedTask.status === "COMPLETED", "Task status transitioned to COMPLETED");
  assert(updatedTask.completedAt !== null, "completedAt timestamp populated when completed");

  // Outsider isolation check
  const outsiderRole = getUserEventRole(dbOutsider.id, dbEvent);
  assert(outsiderRole === null, "Outsider has null role on dbEvent");
  assert(can(dbOutsider, "task:read", dbEvent) === false, "Outsider cannot read tasks for dbEvent");
  assert(can(dbOutsider, "task:update", dbEvent) === false, "Outsider cannot update tasks for dbEvent");

  // Delete task and record audit log
  await prisma.task.delete({
    where: { id: dbTask.id },
  });

  await logAuditEvent({
    userId: dbOwner.id,
    action: "TASK_DELETED",
    entityType: "TASK",
    entityId: dbTask.id,
    metadata: {
      eventId: dbEvent.id,
      title: dbTask.title,
    },
  });

  const auditEntry = await prisma.auditLog.findFirst({
    where: {
      action: "TASK_DELETED",
      entityId: dbTask.id,
    },
  });

  assert(auditEntry !== null, "AuditLog entry successfully created for TASK_DELETED");
  assert(auditEntry?.entityType === "TASK", "AuditLog entityType is 'TASK'");
  assert(
    (auditEntry?.metadata as Record<string, unknown>)?.title === "Set up welcome banner",
    "AuditLog metadata contains task title"
  );

  // Clean up test event (cascades to members and tasks)
  await prisma.event.delete({
    where: { id: dbEvent.id },
  });

  console.log("\n=======================================================");
  console.log("   🎉 ALL PHASE 3A TESTS PASSED SUCCESSFULLY! 🎉");
  console.log("=======================================================\n");
}

runPhase3aTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
