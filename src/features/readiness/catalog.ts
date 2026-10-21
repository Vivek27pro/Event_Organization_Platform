import {
  ReadinessCheck,
  ReadinessFacts,
  ReadinessEvaluationResult,
  EvaluatedReadinessCheck,
  ReadinessCheckSeverity,
} from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Data Mappings & Keywords (easily editable data-driven configurations)
// ─────────────────────────────────────────────────────────────────────────────

export interface CategoryVendorRequirement {
  serviceType: "CATERING" | "PHOTOGRAPHY" | "DECORATION" | "VENUE" | "SECURITY" | "EQUIPMENT" | "DJ_MUSIC" | "TRANSPORT";
  label: string;
  weight: number;
  severity: ReadinessCheckSeverity;
  allowVenueSetFallback?: boolean; // If true and facts.hasVenue is true, satisfied without vendor
}

/**
 * Category-to-Vendor Requirements mapping.
 * Categories not listed here require no vendor checks.
 */
export const CATEGORY_VENDOR_REQUIREMENTS: Record<string, CategoryVendorRequirement[]> = {
  wedding: [
    { serviceType: "CATERING", label: "Wedding Catering", weight: 5, severity: "CRITICAL" },
    { serviceType: "PHOTOGRAPHY", label: "Photography & Videography", weight: 4, severity: "IMPORTANT" },
    { serviceType: "DECORATION", label: "Stage & Floral Decoration", weight: 3, severity: "IMPORTANT" },
    { serviceType: "VENUE", label: "Banquet Venue", weight: 5, severity: "CRITICAL", allowVenueSetFallback: true },
  ],
  birthday: [
    { serviceType: "CATERING", label: "Party Catering & Cake", weight: 4, severity: "IMPORTANT" },
    { serviceType: "DECORATION", label: "Theme Decoration", weight: 3, severity: "NICE" },
  ],
  corporate: [
    { serviceType: "VENUE", label: "Conference / Hall Venue", weight: 5, severity: "CRITICAL", allowVenueSetFallback: true },
    { serviceType: "CATERING", label: "Lunch & Coffee Catering", weight: 4, severity: "IMPORTANT" },
  ],
  conference: [
    { serviceType: "VENUE", label: "Auditorium / Hall Venue", weight: 5, severity: "CRITICAL", allowVenueSetFallback: true },
    { serviceType: "CATERING", label: "Conference Catering", weight: 4, severity: "IMPORTANT" },
  ],
  concert: [
    { serviceType: "SECURITY", label: "Crowd Security & Bouncers", weight: 5, severity: "CRITICAL" },
    { serviceType: "EQUIPMENT", label: "Audio & Stage Equipment", weight: 5, severity: "CRITICAL" },
    { serviceType: "DJ_MUSIC", label: "Artists / Sound Engineers", weight: 4, severity: "IMPORTANT" },
  ],
  festival: [
    { serviceType: "SECURITY", label: "Event Security Team", weight: 5, severity: "CRITICAL" },
    { serviceType: "EQUIPMENT", label: "Staging & Power Equipment", weight: 4, severity: "IMPORTANT" },
    { serviceType: "DJ_MUSIC", label: "Music & Entertainment", weight: 3, severity: "NICE" },
  ],
  sports: [
    { serviceType: "SECURITY", label: "Field / Stadium Security", weight: 4, severity: "IMPORTANT" },
    { serviceType: "TRANSPORT", label: "Team Transport / Logistics", weight: 2, severity: "NICE" },
  ],
};

/**
 * Keyword lists used for "best-effort" safety and logistics checks.
 */
export const SAFETY_TASK_KEYWORDS = [
  "security",
  "guard",
  "police",
  "emergency",
  "first aid",
  "medical",
  "paramedic",
  "ambulance",
  "fire",
  "evacuation",
  "safety",
];

export const PARKING_TRANSPORT_KEYWORDS = [
  "parking",
  "valet",
  "transport",
  "shuttle",
  "bus",
  "logistics",
  "traffic",
];

export const SCHEDULE_MANDATORY_CATEGORIES = [
  "conference",
  "college",
  "festival",
  "corporate",
];

// ─────────────────────────────────────────────────────────────────────────────
// 2. Comprehensive Readiness Catalog
// ─────────────────────────────────────────────────────────────────────────────

export const READINESS_CATALOG: ReadinessCheck[] = [
  // ─── Module: Basics ────────────────────────────────────────────────────────
  {
    id: "basics_name",
    label: "Event Name",
    module: "basics",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "edit",
    whyItMatters: "A clear, recognizable title is required so attendees and team members know what event they are coordinating.",
    isApplicable: () => true,
    isPassed: (facts) => facts.name.trim().length > 0,
  },
  {
    id: "basics_category",
    label: "Event Category",
    module: "basics",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "edit",
    whyItMatters: "Setting an event category unlocks specialized planning checklists, timelines, and vendor requirements.",
    isApplicable: () => true,
    isPassed: (facts) => facts.categorySlug.length > 0,
  },
  {
    id: "basics_date",
    label: "Date and Time Scheduled",
    module: "basics",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "edit",
    whyItMatters: "Milestones, deadlines, and attendee schedules cannot be calculated without a confirmed date.",
    isApplicable: () => true,
    isPassed: (facts) => facts.hasStartsAt,
  },
  {
    id: "basics_description",
    label: "Event Description & Requirements",
    module: "basics",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "edit",
    whyItMatters: "A helpful description explains event goals to organizers and gives attendees essential context.",
    isApplicable: () => true,
    isPassed: (facts) => facts.hasDescription,
  },
  {
    id: "basics_banner",
    label: "Event Cover Banner",
    module: "basics",
    weight: 2,
    severity: "NICE",
    targetTab: "settings",
    whyItMatters: "A custom cover visual establishes strong event branding on public pages and shared invites.",
    isApplicable: () => true,
    isPassed: (facts) => facts.hasBanner,
  },
  {
    id: "basics_contact_email",
    label: "Organizer Contact Email",
    module: "basics",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "settings",
    whyItMatters: "Public events require a verified inquiry email so prospective attendees can ask questions.",
    isApplicable: (facts) => facts.isPublic,
    isPassed: (facts) => facts.hasContactEmail,
  },

  // ─── Module: Location ──────────────────────────────────────────────────────
  {
    id: "location_venue_address",
    label: "Physical Venue and Address",
    module: "location",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "edit",
    whyItMatters: "In-person and hybrid attendees require a physical location to navigate to the venue.",
    isApplicable: (facts) => facts.mode === "IN_PERSON" || facts.mode === "HYBRID",
    isPassed: (facts) => facts.hasVenue && facts.hasAddress,
  },
  {
    id: "location_meeting_url",
    label: "Virtual Meeting URL",
    module: "location",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "edit",
    whyItMatters: "Online and hybrid attendees need a video conference or livestream link to join.",
    isApplicable: (facts) => facts.mode === "ONLINE" || facts.mode === "HYBRID",
    isPassed: (facts) => facts.hasMeetingUrl,
  },

  // ─── Module: Planning ──────────────────────────────────────────────────────
  {
    id: "planning_min_tasks",
    label: "Task Checklist (At least 5 tasks)",
    module: "planning",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "tasks",
    whyItMatters: "Organizing an event requires breaking work into actionable responsibilities to prevent last-minute chaos.",
    fixDefinition: {
      actionLabel: "Create Starter Tasks",
      items: [
        {
          kind: "TASK",
          payload: {
            title: "Confirm event venue / tech setup",
            description: "Verify reservation details, audiovisual equipment, and entry protocols.",
            priority: "HIGH",
            daysBeforeEvent: 14,
          },
        },
        {
          kind: "TASK",
          payload: {
            title: "Finalize attendee communication & reminders",
            description: "Prepare pre-event guidance, itinerary, and venue directions.",
            priority: "MEDIUM",
            daysBeforeEvent: 7,
          },
        },
        {
          kind: "TASK",
          payload: {
            title: "Coordinate supplies and event day kit",
            description: "Gather badges, signs, printouts, and stationery.",
            priority: "MEDIUM",
            daysBeforeEvent: 3,
          },
        },
        {
          kind: "TASK",
          payload: {
            title: "Conduct team briefing walkthrough",
            description: "Review staff responsibilities, door schedule, and emergency contacts.",
            priority: "HIGH",
            daysBeforeEvent: 1,
          },
        },
        {
          kind: "TASK",
          payload: {
            title: "Post-event wrap up and thank-yous",
            description: "Collect lost items, settle remaining vendor dues, and send attendee survey.",
            priority: "LOW",
            daysBeforeEvent: 0,
          },
        },
      ],
    },
    isApplicable: () => true,
    isPassed: (facts) => facts.totalTasksCount >= 5,
  },
  {
    id: "planning_no_overdue",
    label: "No Overdue Tasks",
    module: "planning",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "tasks",
    whyItMatters: "Overdue tasks block dependent milestones and increase execution risk as the date approaches.",
    isApplicable: (facts) => facts.totalTasksCount > 0,
    isPassed: (facts) => facts.overdueTasksCount === 0,
  },
  {
    id: "planning_schedule",
    label: "Agenda & Schedule Items",
    module: "planning",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "schedule",
    whyItMatters: "Conferences, festivals, and corporate events require a published timeline for speakers and guests.",
    isApplicable: (facts) => SCHEDULE_MANDATORY_CATEGORIES.some((c) => facts.categorySlug.includes(c)),
    isPassed: (facts) => facts.scheduleItemsCount > 0,
  },
  {
    id: "planning_team_size",
    label: "Multi-Person Team for Large Event",
    module: "planning",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "settings",
    whyItMatters: "Events with over 100 attendees are difficult for a solo organizer to handle alone on event day.",
    isApplicable: (facts) => facts.expectedAttendees > 100,
    isPassed: (facts) => facts.teamMembersCount > 1,
  },

  // ─── Module: Audience ──────────────────────────────────────────────────────
  {
    id: "audience_capacity",
    label: "Attendance Capacity Defined",
    module: "audience",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "edit",
    whyItMatters: "Having an expected headcount or capacity ceiling ensures proper venue sizing and catering quantities.",
    isApplicable: () => true,
    isPassed: (facts) => facts.hasMaxCapacity || facts.expectedAttendees > 0,
  },
  {
    id: "audience_public_registration",
    label: "Registration / RSVP Method for Public Event",
    module: "audience",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "forms",
    whyItMatters: "Public events need a live registration form, RSVP link, or ticket tier for attendees to sign up.",
    fixDefinition: {
      actionLabel: "Create Registration Form",
      items: [
        {
          kind: "FORM",
          payload: {
            templateId: "general_registration",
            reason: "Standard attendee sign-up form with name, email, and attendance confirmation.",
          },
        },
      ],
    },
    isApplicable: (facts) => facts.isPublic,
    isPassed: (facts) => facts.publishedFormsCount > 0 || facts.rsvpEnabled || facts.activeTicketTypesCount > 0,
  },
  {
    id: "audience_private_guests",
    label: "Guest List Seeded for Private Event",
    module: "audience",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "guests",
    whyItMatters: "Private and invite-only events require a guest list to dispatch personal invitations and track RSVPs.",
    isApplicable: (facts) => !facts.isPublic,
    isPassed: (facts) => facts.guestsCount > 0,
  },

  // ─── Module: Tickets ───────────────────────────────────────────────────────
  {
    id: "tickets_active_tier",
    label: "Active Ticket Tier Available",
    module: "tickets",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "tickets",
    whyItMatters: "Paid events and public ticketed events require at least one active tier for attendees to acquire entry passes.",
    isApplicable: (facts) => facts.isPaid || (facts.isPublic && facts.hasTickets),
    isPassed: (facts) => facts.activeTicketTypesCount > 0,
  },

  // ─── Module: Safety & Operations (for large in-person gatherings) ───────────
  {
    id: "safety_security",
    label: "Crowd Security or Stewarding Plan",
    module: "safety",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "vendors",
    whyItMatters: "Large in-person gatherings require designated crowd management or security to maintain attendee safety.",
    fixDefinition: {
      actionLabel: "Add Security Vendor",
      items: [
        {
          kind: "VENDOR",
          payload: {
            serviceType: "SECURITY",
            reason: "Designated crowd control, perimeter security, and bag check team.",
          },
        },
      ],
    },
    isApplicable: (facts) => facts.expectedAttendees >= 100 && (facts.mode === "IN_PERSON" || facts.mode === "HYBRID"),
    isPassed: (facts) =>
      facts.coveredVendorServiceTypes.includes("SECURITY") ||
      facts.hasSafetyTask,
  },
  {
    id: "safety_emergency_plan",
    label: "Emergency Protocol or Safety Document",
    module: "safety",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "documents",
    whyItMatters: "Documenting first aid points, emergency exits, and medical contacts mitigates emergency risks.",
    fixDefinition: {
      actionLabel: "Add Safety Plan Task",
      items: [
        {
          kind: "TASK",
          payload: {
            title: "Draft emergency safety protocol & first aid contact list",
            description: "Identify nearest hospital, emergency exits, and assigned first-aider.",
            priority: "HIGH",
            daysBeforeEvent: 10,
          },
        },
      ],
    },
    isApplicable: (facts) => facts.expectedAttendees >= 100 && (facts.mode === "IN_PERSON" || facts.mode === "HYBRID"),
    isPassed: (facts) => facts.safetyDocumentsCount > 0 || facts.hasSafetyTask,
  },
  {
    id: "safety_parking_transport",
    label: "Parking or Transport Guidance",
    module: "safety",
    weight: 2,
    severity: "NICE",
    targetTab: "tasks",
    whyItMatters: "In-person crowds create vehicular congestion unless parking areas or transit routes are coordinated.",
    fixDefinition: {
      actionLabel: "Add Parking Logistics Task",
      items: [
        {
          kind: "TASK",
          payload: {
            title: "Coordinate attendee parking and public transit directions",
            description: "Confirm parking capacity, overflow lots, or nearest transit stop instructions.",
            priority: "LOW",
            daysBeforeEvent: 7,
          },
        },
      ],
    },
    isApplicable: (facts) => facts.expectedAttendees >= 100 && (facts.mode === "IN_PERSON" || facts.mode === "HYBRID"),
    isPassed: (facts) =>
      facts.hasParkingTransport ||
      facts.coveredVendorServiceTypes.includes("TRANSPORT"),
  },

  // ─── Module: Money & Budget ────────────────────────────────────────────────
  {
    id: "money_budget_set",
    label: "Event Total Budget Defined",
    module: "money",
    weight: 3,
    severity: "IMPORTANT",
    targetTab: "budget",
    whyItMatters: "Establishing a financial ceiling prevents unanticipated expenses across venue and suppliers.",
    isApplicable: () => true,
    isPassed: (facts) => facts.hasTotalBudget,
  },
  {
    id: "money_planned_budget",
    label: "Category Budget Within Limits",
    module: "money",
    weight: 5,
    severity: "CRITICAL",
    targetTab: "budget",
    whyItMatters: "Planned category allocations must not exceed total event budget to avoid overspending.",
    isApplicable: (facts) => facts.hasTotalBudget,
    isPassed: (facts) => facts.plannedBudgetPaise <= facts.totalBudgetPaise,
  },
  {
    id: "money_no_overdue_payments",
    label: "No Overdue Vendor Payments",
    module: "money",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "vendors",
    whyItMatters: "Overdue payments strain vendor relationships and risk last-minute supplier cancellations.",
    isApplicable: () => true,
    isPassed: (facts) => !facts.hasOverdueVendorPayment,
  },

  // ─── Module: Event Day Operations ──────────────────────────────────────────
  {
    id: "event_day_checkin_staff",
    label: "Dedicated Door Check-in Staff",
    module: "event_day",
    weight: 4,
    severity: "IMPORTANT",
    targetTab: "settings",
    whyItMatters: "For ticketed events starting within 14 days, having authorized check-in staff prevents long door queues.",
    isApplicable: (facts) =>
      facts.daysToStart !== null &&
      facts.daysToStart >= 0 &&
      facts.daysToStart <= 14 &&
      facts.hasTickets,
    isPassed: (facts) => facts.checkinStaffCount > 0,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 3. Dynamic Category Vendor Checks Generator
// ─────────────────────────────────────────────────────────────────────────────

export function getCategoryVendorChecks(categorySlug: string): ReadinessCheck[] {
  const normalizedCategory = Object.keys(CATEGORY_VENDOR_REQUIREMENTS).find((k) =>
    categorySlug.toLowerCase().includes(k)
  );

  if (!normalizedCategory) return [];

  const reqs = CATEGORY_VENDOR_REQUIREMENTS[normalizedCategory];
  return reqs.map((req) => ({
    id: `vendor_${req.serviceType.toLowerCase()}`,
    label: `${req.label} Confirmed`,
    module: "vendors",
    weight: req.weight,
    severity: req.severity,
    targetTab: "vendors",
    whyItMatters: `For ${normalizedCategory} events, locking in ${req.label.toLowerCase()} is essential for smooth execution.`,
    fixDefinition: {
      actionLabel: `Add ${req.label} Placeholder`,
      items: [
        {
          kind: "VENDOR",
          payload: {
            serviceType: req.serviceType,
            reason: `Required supplier for ${normalizedCategory} events.`,
          },
        },
      ],
    },
    isApplicable: () => true,
    isPassed: (facts) => {
      if (req.allowVenueSetFallback && facts.hasVenue) {
        return true;
      }
      return facts.coveredVendorServiceTypes.includes(req.serviceType);
    },
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Pure Readiness Evaluation Function
// ─────────────────────────────────────────────────────────────────────────────

const SEVERITY_ORDER: Record<ReadinessCheckSeverity, number> = {
  CRITICAL: 0,
  IMPORTANT: 1,
  NICE: 2,
};

export function getReadinessScoreLabel(score: number | null): string {
  if (score === null || score === undefined) return "Not applicable";
  if (score < 40) return "Just starting";
  if (score < 70) return "Getting there";
  if (score < 90) return "Almost ready";
  return "Ready";
}

export function evaluateReadiness(facts: ReadinessFacts): ReadinessEvaluationResult {
  const staticChecks = READINESS_CATALOG;
  const vendorChecks = getCategoryVendorChecks(facts.categorySlug);
  const allChecks = [...staticChecks, ...vendorChecks];

  let applicableWeight = 0;
  let passedWeight = 0;
  let passedCount = 0;
  let applicableCount = 0;

  const evaluatedChecks: EvaluatedReadinessCheck[] = [];
  const passedChecks: EvaluatedReadinessCheck[] = [];
  const missingChecks: EvaluatedReadinessCheck[] = [];
  const failedIds: string[] = [];

  for (const check of allChecks) {
    const isApp = check.isApplicable(facts);
    if (!isApp) {
      evaluatedChecks.push({
        id: check.id,
        label: check.label,
        module: check.module,
        weight: check.weight,
        severity: check.severity,
        whyItMatters: check.whyItMatters,
        targetTab: check.targetTab,
        status: "NOT_APPLICABLE",
      });
      continue;
    }

    applicableCount++;
    applicableWeight += check.weight;

    const isPass = check.isPassed(facts);
    if (isPass) {
      passedCount++;
      passedWeight += check.weight;
      const evalCheck: EvaluatedReadinessCheck = {
        id: check.id,
        label: check.label,
        module: check.module,
        weight: check.weight,
        severity: check.severity,
        whyItMatters: check.whyItMatters,
        targetTab: check.targetTab,
        status: "PASS",
      };
      evaluatedChecks.push(evalCheck);
      passedChecks.push(evalCheck);
    } else {
      failedIds.push(check.id);
      const evalCheck: EvaluatedReadinessCheck = {
        id: check.id,
        label: check.label,
        module: check.module,
        weight: check.weight,
        severity: check.severity,
        whyItMatters: check.whyItMatters,
        targetTab: check.targetTab,
        status: "FAIL",
        fixDefinition: check.fixDefinition,
      };
      evaluatedChecks.push(evalCheck);
      missingChecks.push(evalCheck);
    }
  }

  // Score calculation: passedWeight / applicableWeight * 100 rounded down
  let score: number | null = null;
  let scoreLabel: ReadinessEvaluationResult["scoreLabel"] = "Not applicable";

  if (applicableWeight > 0) {
    score = Math.floor((passedWeight / applicableWeight) * 100);
    scoreLabel = getReadinessScoreLabel(score) as ReadinessEvaluationResult["scoreLabel"];
  }

  // Sort missing checks: CRITICAL first, then IMPORTANT, then NICE, then module name
  missingChecks.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.module.localeCompare(b.module);
  });

  return {
    score,
    scoreLabel,
    passedCount,
    failedCount: missingChecks.length,
    applicableCount,
    totalChecksCount: allChecks.length,
    checks: evaluatedChecks,
    passedChecks,
    missingChecks,
    failedIds,
  };
}
