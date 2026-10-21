import { computeEventOccupancy } from "@/features/tickets/validation";

export interface EventAttentionInput {
  id: string;
  status: "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED" | string;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  venueName?: string | null;
  meetingUrl?: string | null;
  description?: string | null;
  maxCapacity?: number | null;
  totalBudgetPaise?: number | null;
  paymentType?: "FREE" | "PAID" | string;
  bannerUrl?: string | null;
}

export interface TaskAttentionInput {
  id: string;
  status: "TODO" | "IN_PROGRESS" | "COMPLETED" | string;
  deadline?: Date | string | null;
}

export interface AttentionItem {
  id: string;
  title: string;
  message: string;
  severity: "critical" | "warning" | "info";
  href?: string;
  linkText?: string;
}

export interface ScheduleAttentionInput {
  id: string;
}

export interface GuestAttentionInput {
  id: string;
  status: "INVITED" | "REGISTERED" | "CONFIRMED" | "DECLINED" | "ATTENDED" | "NO_SHOW" | string;
  partySize?: number;
}

export interface VendorAttentionInput {
  id: string;
  status: "POTENTIAL" | "CONTACTED" | "NEGOTIATING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | string;
  costPaise: number;
  paidPaise: number;
  paymentDueDate?: Date | string | null;
  budgetCategory?: string | null;
}

export interface BudgetPlanAttentionInput {
  category: string;
  plannedPaise: number;
}

export interface ExpenseAttentionInput {
  category: string;
  amountPaise: number;
}

export interface FormAttentionInput {
  id: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | string;
  maxResponses?: number | null;
  responseCount?: number;
}

export interface DocumentAttentionInput {
  id: string;
  vendorId?: string | null;
  sizeBytes: number;
}

export interface TicketTypeAttentionInput {
  id: string;
  name: string;
  pricePaise: number;
  quantityTotal: number;
  soldCount?: number;
  isActive: boolean;
  saleStartsAt?: Date | string | null;
  saleEndsAt?: Date | string | null;
}

export interface TeamMemberAttentionInput {
  userId: string;
  role: string;
}

export interface EventInviteAttentionInput {
  id: string;
  status: string;
  createdAt: Date | string;
}

export interface AttentionContextParams {
  event: EventAttentionInput;
  tasks?: TaskAttentionInput[];
  scheduleItems?: ScheduleAttentionInput[];
  guests?: GuestAttentionInput[];
  vendors?: VendorAttentionInput[];
  budgetPlans?: BudgetPlanAttentionInput[];
  expenses?: ExpenseAttentionInput[];
  forms?: FormAttentionInput[];
  documents?: DocumentAttentionInput[];
  ticketTypes?: TicketTypeAttentionInput[];
  ticketsCompletedCount?: number;
  teamMembers?: TeamMemberAttentionInput[];
  invites?: EventInviteAttentionInput[];
  aiRecommendationsCount?: number;
  latestReadinessSnapshotCreatedAt?: Date | string | null;
  userRole?: string;
  now?: Date;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Checks if a task is overdue (deadline passed and status is not COMPLETED).
 */
export function isTaskOverdue(task: TaskAttentionInput, now: Date = new Date()): boolean {
  if (task.status === "COMPLETED" || !task.deadline) {
    return false;
  }
  const deadlineTime = new Date(task.deadline).getTime();
  return deadlineTime < now.getTime();
}

/**
 * Checks if a task is due within the next 3 days (not completed, deadline between now and now + 3 days).
 */
export function isTaskDueSoon(task: TaskAttentionInput, now: Date = new Date()): boolean {
  if (task.status === "COMPLETED" || !task.deadline) {
    return false;
  }
  const deadlineTime = new Date(task.deadline).getTime();
  const nowTime = now.getTime();
  const diff = deadlineTime - nowTime;
  return diff >= 0 && diff <= THREE_DAYS_MS;
}

/**
 * Computes task statistics: total, completed, completion percentage (0 if 0 tasks),
 * overdue tasks count, and tasks due in the next 3 days.
 */
export function calculateTaskStats(
  tasks: TaskAttentionInput[],
  now: Date = new Date()
): {
  total: number;
  completed: number;
  percentage: number;
  overdueCount: number;
  dueSoonCount: number;
} {
  const total = tasks.length;
  if (total === 0) {
    return {
      total: 0,
      completed: 0,
      percentage: 0,
      overdueCount: 0,
      dueSoonCount: 0,
    };
  }

  let completed = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;

  for (const t of tasks) {
    if (t.status === "COMPLETED") {
      completed++;
    } else {
      if (isTaskOverdue(t, now)) {
        overdueCount++;
      } else if (isTaskDueSoon(t, now)) {
        dueSoonCount++;
      }
    }
  }

  const percentage = Math.round((completed / total) * 100);

  return {
    total,
    completed,
    percentage,
    overdueCount,
    dueSoonCount,
  };
}

/**
 * Calculates human-friendly remaining days or event status string.
 */
export function getDaysRemaining(
  startsAt?: Date | string | null,
  endsAt?: Date | string | null,
  now: Date = new Date()
): {
  label: string;
  status: "upcoming" | "in_progress" | "ended" | "unset";
  days?: number;
} {
  if (!startsAt) {
    return { label: "Date not set", status: "unset" };
  }

  const startTime = new Date(startsAt).getTime();
  const endTime = endsAt ? new Date(endsAt).getTime() : null;
  const nowTime = now.getTime();

  if (endTime && nowTime > endTime) {
    return { label: "Event finished", status: "ended" };
  }

  if (nowTime > startTime) {
    if (endTime && nowTime <= endTime) {
      return { label: "Happening now", status: "in_progress" };
    }
    return { label: "Event started", status: "in_progress" };
  }

  const diffMs = startTime - nowTime;
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  if (days <= 0) {
    return { label: "Starts today", status: "upcoming", days: 0 };
  }
  if (days === 1) {
    return { label: "Tomorrow (1 day left)", status: "upcoming", days: 1 };
  }
  return { label: `${days} days left`, status: "upcoming", days };
}

/**
 * Pure rule-based attention engine.
 * Evaluates the required attention rules:
 * 1. event is a DRAFT and starts in less than 14 days
 * 2. no venue or meeting link set
 * 3. no description set
 * 4. no tasks created yet
 * 5. N overdue tasks
 * 6. tasks due within 3 days
 * 7. no schedule items added yet for events that are PUBLISHED and start in less than 30 days
 * 8. PUBLISHED event starting in under 30 days with zero guests
 * 9. more than 50% of invited guests have not responded and the event starts in under 14 days
 * 10. headcount capacity warnings (>=90% info, >100% warning)
 * 11. PUBLISHED event starting in under 30 days with no CONFIRMED vendor
 * 12. vendor payment overdue
 * 13. vendor payment due within 3 days
 * 14. spent + committed > total budget
 * 15. sum of category plans > total budget
 * 16. no budget set on event starting in under 30 days
 */
export function getEventAttentionItems(
  eventOrParams: EventAttentionInput | AttentionContextParams,
  tasksOrNow?: TaskAttentionInput[] | Date,
  scheduleOrNow?: ScheduleAttentionInput[] | Date,
  guestsOrMaybeNow?: GuestAttentionInput[] | Date,
  vendorsOrMaybeNow?: VendorAttentionInput[] | Date,
  budgetPlansOrMaybeNow?: BudgetPlanAttentionInput[] | Date,
  expensesOrMaybeNow?: ExpenseAttentionInput[] | Date,
  maybeNow?: Date
): AttentionItem[] {
  let event: EventAttentionInput;
  let tasks: TaskAttentionInput[] = [];
  let scheduleItems: ScheduleAttentionInput[] = [];
  let guests: GuestAttentionInput[] | undefined = undefined;
  let vendors: VendorAttentionInput[] | undefined = undefined;
  let budgetPlans: BudgetPlanAttentionInput[] | undefined = undefined;
  let expenses: ExpenseAttentionInput[] | undefined = undefined;
  let forms: FormAttentionInput[] | undefined = undefined;
  let documents: DocumentAttentionInput[] | undefined = undefined;
  let ticketTypes: TicketTypeAttentionInput[] | undefined = undefined;
  let ticketsCompletedCount: number | undefined = undefined;
  let teamMembers: TeamMemberAttentionInput[] | undefined = undefined;
  let invites: EventInviteAttentionInput[] | undefined = undefined;
  let aiRecommendationsCount: number | undefined = undefined;
  let userRole: string | undefined = undefined;
  let latestReadinessSnapshotCreatedAt: Date | string | null | undefined = undefined;
  let now: Date = new Date();

  if ("event" in eventOrParams && eventOrParams.event) {
    const p = eventOrParams as AttentionContextParams;
    event = p.event;
    tasks = p.tasks || [];
    scheduleItems = p.scheduleItems || [];
    guests = p.guests;
    vendors = p.vendors;
    budgetPlans = p.budgetPlans;
    expenses = p.expenses;
    forms = p.forms;
    documents = p.documents;
    ticketTypes = p.ticketTypes;
    ticketsCompletedCount = p.ticketsCompletedCount;
    teamMembers = p.teamMembers;
    invites = p.invites;
    aiRecommendationsCount = p.aiRecommendationsCount;
    latestReadinessSnapshotCreatedAt = p.latestReadinessSnapshotCreatedAt;
    userRole = p.userRole;
    if (p.now) now = p.now;
  } else {
    event = eventOrParams as EventAttentionInput;
    if (tasksOrNow instanceof Date) {
      now = tasksOrNow;
    } else if (Array.isArray(tasksOrNow)) {
      tasks = tasksOrNow;
      if (scheduleOrNow instanceof Date) {
        now = scheduleOrNow;
      } else if (Array.isArray(scheduleOrNow)) {
        scheduleItems = scheduleOrNow;
        if (guestsOrMaybeNow instanceof Date) {
          now = guestsOrMaybeNow;
        } else if (Array.isArray(guestsOrMaybeNow)) {
          guests = guestsOrMaybeNow;
          if (vendorsOrMaybeNow instanceof Date) {
            now = vendorsOrMaybeNow;
          } else if (Array.isArray(vendorsOrMaybeNow)) {
            vendors = vendorsOrMaybeNow;
            if (budgetPlansOrMaybeNow instanceof Date) {
              now = budgetPlansOrMaybeNow;
            } else if (Array.isArray(budgetPlansOrMaybeNow)) {
              budgetPlans = budgetPlansOrMaybeNow;
              if (expensesOrMaybeNow instanceof Date) {
                now = expensesOrMaybeNow;
              } else if (Array.isArray(expensesOrMaybeNow)) {
                expenses = expensesOrMaybeNow;
                if (maybeNow instanceof Date) {
                  now = maybeNow;
                }
              }
            }
          }
        }
      }
    }
  }

  const items: AttentionItem[] = [];

  // Rule 1: event is a DRAFT and starts in less than 14 days
  if (event.status === "DRAFT" && event.startsAt) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff < FOURTEEN_DAYS_MS) {
      items.push({
        id: "draft_starting_soon",
        title: "Draft Event Starting Soon",
        message: "This event is scheduled to start in less than 14 days but is still in Draft status.",
        severity: "critical",
        href: `/dashboard/events/${event.id}/settings`,
        linkText: "Review & Publish",
      });
    }
  }

  // Rule 2: no venue or meeting link set
  const hasVenue = Boolean(event.venueName && event.venueName.trim().length > 0);
  const hasMeeting = Boolean(event.meetingUrl && event.meetingUrl.trim().length > 0);
  if (!hasVenue && !hasMeeting) {
    items.push({
      id: "missing_location",
      title: "No Location or Meeting Link",
      message: "Attendees need to know where the event is taking place. Specify a venue or online meeting link.",
      severity: "warning",
      href: `/dashboard/events/${event.id}/edit`,
      linkText: "Add Location",
    });
  }

  // Rule 3: no description set
  const hasDescription = Boolean(event.description && event.description.trim().length > 0);
  if (!hasDescription) {
    items.push({
      id: "missing_description",
      title: "Missing Event Description",
      message: "Add an event description so your team and attendees understand event scope and details.",
      severity: "info",
      href: `/dashboard/events/${event.id}/edit`,
      linkText: "Add Description",
    });
  }

  // Rule 4: no tasks created yet
  if (tasks.length === 0) {
    items.push({
      id: "no_tasks",
      title: "No Tasks Created",
      message: "Break down event preparation into actionable checklists and delegate to team members.",
      severity: "info",
      href: `/dashboard/events/${event.id}/tasks`,
      linkText: "Add First Task",
    });
  }

  // Calculate task counts
  const stats = calculateTaskStats(tasks, now);

  // Rule 5: N overdue tasks
  if (stats.overdueCount > 0) {
    items.push({
      id: "overdue_tasks",
      title: `${stats.overdueCount} Overdue Task${stats.overdueCount > 1 ? "s" : ""}`,
      message: `${stats.overdueCount} task${stats.overdueCount > 1 ? "s have" : " has"} passed their deadline and still require completion.`,
      severity: "critical",
      href: `/dashboard/events/${event.id}/tasks?status=all&overdue=true`,
      linkText: "View Overdue Tasks",
    });
  }

  // Rule 6: tasks due within 3 days
  if (stats.dueSoonCount > 0) {
    items.push({
      id: "tasks_due_soon",
      title: `${stats.dueSoonCount} Task${stats.dueSoonCount > 1 ? "s" : ""} Due Soon`,
      message: `${stats.dueSoonCount} task${stats.dueSoonCount > 1 ? "s are" : " is"} due within the next 3 days.`,
      severity: "warning",
      href: `/dashboard/events/${event.id}/tasks`,
      linkText: "View Tasks",
    });
  }

  // Rule 7: No schedule items added yet for events that are PUBLISHED and start in less than 30 days
  if (event.status === "PUBLISHED" && event.startsAt && scheduleItems.length === 0) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < THIRTY_DAYS_MS) {
      items.push({
        id: "no_schedule",
        title: "No Schedule Items Added",
        message: "This event is published and starts in less than 30 days, but has no agenda or schedule items set up yet.",
        severity: "warning",
        href: `/dashboard/events/${event.id}/schedule`,
        linkText: "Add Schedule Items",
      });
    }
  }

  // Rule 8: PUBLISHED event starting in under 30 days with zero guests
  if (guests !== undefined && event.status === "PUBLISHED" && event.startsAt && guests.length === 0) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < THIRTY_DAYS_MS) {
      items.push({
        id: "no_guests",
        title: "No Guests Added",
        message: "This event is published and starts in less than 30 days, but has no guests on the list yet.",
        severity: "warning",
        href: `/dashboard/events/${event.id}/guests`,
        linkText: "Add Guests",
      });
    }
  }

  // Rule 9: More than 50% of invited guests have not responded and event starts in under 14 days
  if (guests !== undefined && event.startsAt && guests.length > 0) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < FOURTEEN_DAYS_MS) {
      const invitedCount = guests.filter((g) => g.status === "INVITED").length;
      if (invitedCount / guests.length > 0.5) {
        items.push({
          id: "low_rsvp_rate",
          title: "Low RSVP Response Rate",
          message: `Over 50% of guests (${invitedCount} of ${guests.length}) have not responded yet and the event starts in less than 14 days.`,
          severity: "warning",
          href: `/dashboard/events/${event.id}/guests`,
          linkText: "Send Reminders",
        });
      }
    }
  }

  // Rule 10: Headcount is at or over 90% of capacity (info) or over 100% (warning)
  // Phase 6A: Shared occupancy across guest RSVPs and completed ticket sales
  if ((guests !== undefined || ticketsCompletedCount !== undefined) && event.maxCapacity && event.maxCapacity > 0) {
    const activeGuestHeadcount = (guests || []).reduce((sum, g) => {
      if (g.status === "CONFIRMED" || g.status === "REGISTERED" || g.status === "ATTENDED") {
        return sum + (g.partySize && g.partySize > 0 ? g.partySize : 1);
      }
      return sum;
    }, 0);

    const totalOccupancy = computeEventOccupancy(
      activeGuestHeadcount,
      ticketsCompletedCount || 0
    );

    if (totalOccupancy > event.maxCapacity) {
      items.push({
        id: "capacity_exceeded",
        title: "Capacity Exceeded",
        message: `Total occupancy (${totalOccupancy}) exceeds maximum event capacity of ${event.maxCapacity}.`,
        severity: "warning",
        href: `/dashboard/events/${event.id}/guests`,
        linkText: "Manage Capacity",
      });
    } else if (totalOccupancy >= event.maxCapacity * 0.9) {
      items.push({
        id: "capacity_near_limit",
        title: "Capacity Near Limit",
        message: `Event is at ${Math.round((totalOccupancy / event.maxCapacity) * 100)}% capacity (${totalOccupancy} of ${event.maxCapacity} spots confirmed).`,
        severity: "info",
        href: `/dashboard/events/${event.id}/guests`,
        linkText: "View Guests",
      });
    }
  }

  // Rule 11: PUBLISHED event starting in under 30 days with no CONFIRMED vendor
  if (vendors !== undefined && event.status === "PUBLISHED" && event.startsAt) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < THIRTY_DAYS_MS) {
      const hasConfirmedVendor = vendors.some(
        (v) => v.status === "CONFIRMED" || v.status === "COMPLETED"
      );
      if (!hasConfirmedVendor) {
        items.push({
          id: "no_confirmed_vendors",
          title: "No Confirmed Vendors",
          message: "This event is published and starts in under 30 days, but has no confirmed vendors.",
          severity: "warning",
          href: `/dashboard/events/${event.id}/vendors`,
          linkText: "Confirm Vendors",
        });
      }
    }
  }

  // Rule 12: Vendor payment overdue (show the count)
  if (vendors !== undefined && vendors.length > 0) {
    const overdueVendors = vendors.filter((v) => {
      if (v.status === "CANCELLED" || v.costPaise <= 0 || v.paidPaise >= v.costPaise || !v.paymentDueDate) {
        return false;
      }
      return new Date(v.paymentDueDate).getTime() < now.getTime();
    });

    if (overdueVendors.length > 0) {
      items.push({
        id: "vendor_payments_overdue",
        title: "Vendor Payment Overdue",
        message: `${overdueVendors.length} vendor payment${overdueVendors.length > 1 ? "s are" : " is"} overdue.`,
        severity: "warning",
        href: `/dashboard/events/${event.id}/vendors`,
        linkText: "View Vendors",
      });
    }
  }

  // Rule 13: Vendor payment due within 3 days
  if (vendors !== undefined && vendors.length > 0) {
    const dueSoonVendors = vendors.filter((v) => {
      if (v.status === "CANCELLED" || v.costPaise <= 0 || v.paidPaise >= v.costPaise || !v.paymentDueDate) {
        return false;
      }
      const dueTime = new Date(v.paymentDueDate).getTime();
      return dueTime >= now.getTime() && dueTime <= now.getTime() + THREE_DAYS_MS;
    });

    if (dueSoonVendors.length > 0) {
      items.push({
        id: "vendor_payments_due_soon",
        title: "Vendor Payment Due Soon",
        message: `${dueSoonVendors.length} vendor payment${dueSoonVendors.length > 1 ? "s are" : " is"} due within the next 3 days.`,
        severity: "info",
        href: `/dashboard/events/${event.id}/vendors`,
        linkText: "View Vendors",
      });
    }
  }

  // Rule 14: Spent + committed is more than the total budget (warning)
  if (event.totalBudgetPaise && event.totalBudgetPaise > 0 && (vendors !== undefined || expenses !== undefined)) {
    let spent = 0;
    let committed = 0;

    if (expenses) {
      for (const e of expenses) {
        spent += Math.max(0, e.amountPaise || 0);
      }
    }

    if (vendors) {
      for (const v of vendors) {
        const cost = Math.max(0, v.costPaise || 0);
        const paid = Math.max(0, v.paidPaise || 0);
        if (v.status === "CANCELLED") {
          if (paid > 0) spent += paid;
        } else {
          spent += paid;
          if (v.status === "CONFIRMED" || v.status === "COMPLETED") {
            committed += Math.max(0, cost - paid);
          }
        }
      }
    }

    if (spent + committed > event.totalBudgetPaise) {
      items.push({
        id: "budget_exceeded",
        title: "Budget Exceeded",
        message: "Total spent and committed expenses exceed the allocated event budget.",
        severity: "warning",
        href: `/dashboard/events/${event.id}/budget`,
        linkText: "Review Budget",
      });
    }
  }

  // Rule 15: Sum of category plans is more than the total budget (info)
  if (event.totalBudgetPaise && event.totalBudgetPaise > 0 && budgetPlans !== undefined && budgetPlans.length > 0) {
    const totalPlanned = budgetPlans.reduce((sum, p) => sum + Math.max(0, p.plannedPaise || 0), 0);
    if (totalPlanned > event.totalBudgetPaise) {
      items.push({
        id: "plans_exceed_budget",
        title: "Category Plans Exceed Budget",
        message: "The sum of planned category budgets exceeds the total event budget.",
        severity: "info",
        href: `/dashboard/events/${event.id}/budget`,
        linkText: "Adjust Plans",
      });
    }
  }

  // Rule 16: No budget set at all on an event starting in under 30 days (info)
  if (
    event.totalBudgetPaise !== undefined &&
    (!event.totalBudgetPaise || event.totalBudgetPaise === 0) &&
    event.startsAt
  ) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < THIRTY_DAYS_MS) {
      items.push({
        id: "no_budget_set",
        title: "No Budget Set",
        message: "This event starts in under 30 days but has no total budget configured.",
        severity: "info",
        href: `/dashboard/events/${event.id}/budget`,
        linkText: "Set Budget",
      });
    }
  }

  // Rule 17: PUBLISHED event starting in under 30 days with no PUBLISHED form (info)
  if (
    event.status === "PUBLISHED" &&
    event.startsAt &&
    forms !== undefined
  ) {
    const startTime = new Date(event.startsAt).getTime();
    const diff = startTime - now.getTime();
    if (diff > 0 && diff < THIRTY_DAYS_MS) {
      const hasPublishedForm = forms.some((f) => f.status === "PUBLISHED");
      if (!hasPublishedForm) {
        items.push({
          id: "no_published_form",
          title: "No Published Forms",
          message: "This event starts in under 30 days but has no published registration or inquiry forms.",
          severity: "info",
          href: `/dashboard/events/${event.id}/forms`,
          linkText: "Create Form",
        });
      }
    }
  }

  // Rule 18: a PUBLISHED form that has reached maxResponses (info)
  if (forms !== undefined && forms.length > 0) {
    for (const f of forms) {
      if (
        f.status === "PUBLISHED" &&
        f.maxResponses !== null &&
        f.maxResponses !== undefined &&
        (f.responseCount ?? 0) >= f.maxResponses
      ) {
        items.push({
          id: `form_max_responses_${f.id}`,
          title: "Form Response Limit Reached",
          message: "A published form has reached its maximum response capacity and is no longer accepting submissions.",
          severity: "info",
          href: `/dashboard/events/${event.id}/forms`,
          linkText: "View Forms",
        });
      }
    }
  }

  // Rule 19: a CONFIRMED vendor has no linked document (info)
  if (vendors !== undefined && documents !== undefined) {
    const linkedVendorIds = new Set(
      documents
        .map((d) => d.vendorId)
        .filter((vid): vid is string => Boolean(vid))
    );
    const confirmedWithoutDocs = vendors.filter(
      (v) => v.status === "CONFIRMED" && !linkedVendorIds.has(v.id)
    );
    if (confirmedWithoutDocs.length > 0) {
      items.push({
        id: "confirmed_vendors_no_documents",
        title: "Confirmed Vendors Without Documents",
        message: `${confirmedWithoutDocs.length} confirmed vendor${confirmedWithoutDocs.length > 1 ? "s have" : " has"} no linked contract or document attached.`,
        severity: "info",
        href: `/dashboard/events/${event.id}/documents`,
        linkText: "Upload Document",
      });
    }
  }

  // Rule 20: storage use above 90% of the event limit (info) (quota: 200 MB = 209,715,200 bytes)
  if (documents !== undefined) {
    const totalStorageBytes = documents.reduce(
      (sum, d) => sum + (d.sizeBytes || 0),
      0
    );
    const maxStorageBytes = 200 * 1024 * 1024;
    if (totalStorageBytes >= 0.9 * maxStorageBytes) {
      const usedMB = (totalStorageBytes / (1024 * 1024)).toFixed(1);
      items.push({
        id: "event_storage_warning",
        title: "Document Storage Approaching Limit",
        message: `Event document storage has reached ${usedMB} MB (over 90% of the 200 MB quota).`,
        severity: "info",
        href: `/dashboard/events/${event.id}/documents`,
        linkText: "Manage Documents",
      });
    }
  }

  // Rule 21: PAID event with no active ticket type (warning)
  if (
    event.status === "PUBLISHED" &&
    event.paymentType === "PAID" &&
    ticketTypes !== undefined &&
    ticketTypes.filter((t) => t.isActive).length === 0
  ) {
    items.push({
      id: "paid_event_no_active_tickets",
      title: "Paid Event Without Tickets",
      message: "This event is configured as a Paid event, but has no active ticket types set up.",
      severity: "warning",
      href: `/dashboard/events/${event.id}/tickets`,
      linkText: "Configure Tickets",
    });
  }

  // Rule 22: total active ticket quantity is more than maxCapacity (warning)
  if (
    event.maxCapacity &&
    event.maxCapacity > 0 &&
    ticketTypes !== undefined &&
    ticketTypes.length > 0
  ) {
    const totalActiveTicketQuantity = ticketTypes
      .filter((t) => t.isActive)
      .reduce((sum, t) => sum + (t.quantityTotal || 0), 0);

    if (totalActiveTicketQuantity > event.maxCapacity) {
      items.push({
        id: "ticket_quantity_exceeds_capacity",
        title: "Ticket Quantity Exceeds Event Capacity",
        message: `Total quantity of active ticket types (${totalActiveTicketQuantity}) exceeds maximum event capacity of ${event.maxCapacity}.`,
        severity: "warning",
        href: `/dashboard/events/${event.id}/tickets`,
        linkText: "Manage Tickets",
      });
    }
  }

  // Rule 23: a ticket type just sold out (info)
  if (ticketTypes !== undefined && ticketTypes.length > 0) {
    const soldOutTypes = ticketTypes.filter(
      (t) => t.isActive && t.soldCount !== undefined && t.soldCount >= t.quantityTotal
    );
    for (const t of soldOutTypes) {
      items.push({
        id: `ticket_type_sold_out_${t.id}`,
        title: "Ticket Type Sold Out",
        message: `Ticket type "${t.name}" has sold out (${t.soldCount} of ${t.quantityTotal} sold).`,
        severity: "info",
        href: `/dashboard/events/${event.id}/tickets`,
        linkText: "View Tickets",
      });
    }
  }

  // Rule 24: PUBLISHED event with sales window already ended but the event has not started (info)
  if (
    event.status === "PUBLISHED" &&
    event.startsAt &&
    new Date(event.startsAt).getTime() > now.getTime() &&
    ticketTypes !== undefined &&
    ticketTypes.length > 0
  ) {
    const activeTypes = ticketTypes.filter((t) => t.isActive);
    if (
      activeTypes.length > 0 &&
      activeTypes.every(
        (t) => t.saleEndsAt && new Date(t.saleEndsAt).getTime() < now.getTime()
      )
    ) {
      items.push({
        id: "ticket_sales_ended_before_event",
        title: "Ticket Sales Ended Before Event",
        message: "All ticket sales windows have closed, but the event has not started yet.",
        severity: "info",
        href: `/dashboard/events/${event.id}/tickets`,
        linkText: "Extend Sales",
      });
    }
  }

  // Rule 25: PUBLISHED event with no banner URL set (info)
  if (
    event.status === "PUBLISHED" &&
    (!event.bannerUrl || event.bannerUrl.trim().length === 0)
  ) {
    items.push({
      id: "published_event_no_banner",
      title: "No Event Banner Image",
      message: "This published event does not have a banner image set. A banner helps make your public page more engaging.",
      severity: "info",
      href: `/dashboard/events/${event.id}/settings`,
      linkText: "Add Banner",
    });
  }

  // Rule 26: Event starts within 24 hours and has no team member besides the OWNER who can check in (info)
  if (
    event.startsAt &&
    teamMembers !== undefined
  ) {
    const startMs = new Date(event.startsAt).getTime();
    const diffMs = startMs - now.getTime();
    if (diffMs <= 24 * 60 * 60 * 1000 && diffMs >= -24 * 60 * 60 * 1000) {
      const checkInStaff = teamMembers.filter(
        (m) => m.role === "MANAGER" || m.role === "GUEST_MANAGER" || m.role === "VOLUNTEER"
      );
      if (checkInStaff.length === 0) {
        items.push({
          id: "event_starts_soon_no_checkin_staff",
          title: "Invite Staff for Entry",
          message: "This event starts within 24 hours and has no team members assigned to check in attendees.",
          severity: "info",
          href: `/dashboard/events/${event.id}/settings`,
          linkText: "Invite Staff",
        });
      }
    }
  }

  // Rule 27: Pending invites older than 3 days (info)
  if (invites !== undefined && invites.length > 0) {
    const stalePending = invites.filter(
      (i) =>
        i.status === "PENDING" &&
        now.getTime() - new Date(i.createdAt).getTime() >= THREE_DAYS_MS
    );
    if (stalePending.length > 0) {
      items.push({
        id: "pending_invites_older_than_3_days",
        title: "Pending Team Invites Awaiting Response",
        message: `${stalePending.length} team invitation${
          stalePending.length === 1 ? "" : "s"
        } pending for more than 3 days without response.`,
        severity: "info",
        href: `/dashboard/events/${event.id}/settings`,
        linkText: "Review Invites",
      });
    }
  }

  // Rule 28: OWNER/MANAGER only, "No tasks yet and no AI plan generated" for a DRAFT or PUBLISHED event starting in more than 7 days (info, links to the AI tab)
  const isOwnerOrManager = !userRole || userRole === "OWNER" || userRole === "MANAGER";
  if (
    isOwnerOrManager &&
    (event.status === "DRAFT" || event.status === "PUBLISHED") &&
    event.startsAt &&
    tasks.length === 0 &&
    (aiRecommendationsCount === undefined || aiRecommendationsCount === 0)
  ) {
    const startMs = new Date(event.startsAt).getTime();
    const diffMs = startMs - now.getTime();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    if (diffMs > SEVEN_DAYS_MS) {
      items.push({
        id: "no_tasks_no_ai_plan",
        title: "No Tasks or AI Plan Generated",
        message: "This event has no tasks created yet and no AI plan generated. Generate an automated plan to get started.",
        severity: "info",
        href: `/dashboard/events/${event.id}/ai`,
        linkText: "Generate Plan",
      });
    }
  }

  // Rule 29: OWNER/MANAGER only, "Readiness not checked in the last 14 days" for PUBLISHED events starting in under 30 days (info)
  if (isOwnerOrManager && event.status === "PUBLISHED" && event.startsAt) {
    const startMs = new Date(event.startsAt).getTime();
    const diffMs = startMs - now.getTime();
    if (diffMs > 0 && diffMs < THIRTY_DAYS_MS) {
      const notCheckedRecently =
        !latestReadinessSnapshotCreatedAt ||
        now.getTime() - new Date(latestReadinessSnapshotCreatedAt).getTime() >= FOURTEEN_DAYS_MS;

      if (notCheckedRecently) {
        items.push({
          id: "readiness_not_checked_recently",
          title: "Readiness Check Recommended",
          message: "This event is published and starts in under 30 days, but readiness hasn't been checked in over 14 days.",
          severity: "info",
          href: `/dashboard/events/${event.id}/readiness`,
          linkText: "Check Readiness",
        });
      }
    }
  }

  return items;
}
