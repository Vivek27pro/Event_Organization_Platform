import { EventMode, EventStatus, VendorServiceType, TaskPriority } from "@prisma/client";

export type ReadinessCheckSeverity = "CRITICAL" | "IMPORTANT" | "NICE";
export type ReadinessCheckStatus = "PASS" | "FAIL" | "NOT_APPLICABLE";
export type ReadinessModule =
  | "basics"
  | "location"
  | "planning"
  | "audience"
  | "tickets"
  | "vendors"
  | "safety"
  | "money"
  | "event_day";

export interface ReadinessFixTaskPayload {
  title: string;
  description?: string;
  priority: TaskPriority;
  daysBeforeEvent: number;
}

export interface ReadinessFixVendorPayload {
  serviceType: VendorServiceType;
  reason: string;
}

export interface ReadinessFixFormPayload {
  templateId: string;
  reason: string;
}

export type ReadinessFixItem =
  | { kind: "TASK"; payload: ReadinessFixTaskPayload }
  | { kind: "VENDOR"; payload: ReadinessFixVendorPayload }
  | { kind: "FORM"; payload: ReadinessFixFormPayload };

export interface ReadinessFixDefinition {
  actionLabel: string;
  items: ReadinessFixItem[];
}

export interface ReadinessFacts {
  id: string;
  name: string;
  status: EventStatus;
  mode: EventMode;
  categorySlug: string;
  categoryName: string;
  isPaid: boolean;
  isPublic: boolean;
  daysToStart: number | null;
  hasStartsAt: boolean;
  startsAt: Date | null;
  hasDescription: boolean;
  hasBanner: boolean;
  hasContactEmail: boolean;
  hasVenue: boolean;
  hasAddress: boolean;
  hasMeetingUrl: boolean;
  hasMaxCapacity: boolean;
  hasTotalBudget: boolean;
  totalTasksCount: number;
  overdueTasksCount: number;
  scheduleItemsCount: number;
  guestsCount: number;
  confirmedVendorsCount: number;
  coveredVendorServiceTypes: string[]; // CONFIRMED or COMPLETED
  publishedFormsCount: number;
  rsvpEnabled: boolean;
  activeTicketTypesCount: number;
  documentsCount: number;
  safetyDocumentsCount: number; // PLAN or PERMIT
  hasSafetyTask: boolean;
  hasParkingTransport: boolean;
  teamMembersCount: number;
  checkinStaffCount: number; // non-owner members who can check in (MANAGER, GUEST_MANAGER, VOLUNTEER)
  expectedAttendees: number;
  plannedBudgetPaise: number;
  totalBudgetPaise: number;
  hasOverdueVendorPayment: boolean;
  hasTickets: boolean;
}

export interface ReadinessCheck {
  id: string;
  label: string;
  module: ReadinessModule;
  weight: number; // 1 to 5
  severity: ReadinessCheckSeverity;
  whyItMatters: string;
  targetTab: string; // e.g. "settings", "tasks", "schedule", "vendors", "budget", "tickets"
  fixDefinition?: ReadinessFixDefinition;
  isApplicable: (facts: ReadinessFacts) => boolean;
  isPassed: (facts: ReadinessFacts) => boolean;
}

export interface EvaluatedReadinessCheck {
  id: string;
  label: string;
  module: ReadinessModule;
  weight: number;
  severity: ReadinessCheckSeverity;
  whyItMatters: string;
  targetTab: string;
  status: ReadinessCheckStatus;
  fixDefinition?: ReadinessFixDefinition;
  aiTip?: string;
}

export interface ReadinessEvaluationResult {
  score: number | null; // 0 to 100, or null if no applicable checks
  scoreLabel: "Just starting" | "Getting there" | "Almost ready" | "Ready" | "Not applicable";
  passedCount: number;
  failedCount: number;
  applicableCount: number;
  totalChecksCount: number;
  checks: EvaluatedReadinessCheck[];
  passedChecks: EvaluatedReadinessCheck[];
  missingChecks: EvaluatedReadinessCheck[]; // ordered CRITICAL, IMPORTANT, NICE, then module
  failedIds: string[];
}
