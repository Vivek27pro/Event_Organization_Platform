import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { GlobalRole, EventRole, EventStatus, DocumentCategory } from "@prisma/client";
import { prisma } from "@/lib/db";

export type Action =
  | "admin:access"
  | "admin:manage_users"
  | "profile:edit"
  | "event:create"
  | "event:read"
  | "event:update"
  | "event:delete"
  | "event:publish"
  | "event:cancel"
  | "event:customize"
  | "team:manage"
  | "task:create"
  | "task:read"
  | "task:update"
  | "task:status_change"
  | "task:delete"
  | "schedule:create"
  | "schedule:read"
  | "schedule:update"
  | "schedule:delete"
  | "guest:create"
  | "guest:read"
  | "guest:update"
  | "guest:delete"
  | "guest:import"
  | "guest:invite"
  | "vendor:create"
  | "vendor:read"
  | "vendor:update"
  | "vendor:delete"
  | "budget:read"
  | "budget:update"
  | "expense:create"
  | "expense:update"
  | "expense:delete"
  | "form:create"
  | "form:read"
  | "form:update"
  | "form:delete"
  | "form:publish"
  | "form:close"
  | "form:response_read"
  | "form:response_delete"
  | "document:create"
  | "document:read"
  | "document:download"
  | "document:update"
  | "document:delete"
  | "ticket:create"
  | "ticket:read"
  | "ticket:update"
  | "ticket:delete"
  | "order:read"
  | "checkin:tickets"
  | "checkin:guests"
  | "checkin:undo"
  | "ai:use"
  | "ai.use"
  | "readiness:use"
  | "readiness.use"
  | "nudges:view"
  | "nudges.view"
  | "template:apply"
  | "template.apply"
  | "explore:manage"
  | "explore.manage"
  | (string & {});

export type RoleCapabilityValue = boolean | "conditional";

export interface PermissionDefinition {
  action: Action;
  category: string;
  label: string;
  description: string;
  roles: Record<EventRole, RoleCapabilityValue>;
}

/**
 * Unified Explicit Permission Matrix (Phase 7A)
 * Maps every event-scoped action to each EventRole.
 * This is the single source of truth for both runtime checks in can()
 * and the "What can each role do?" comparison table in the settings UI.
 */
export const ROLE_PERMISSIONS_MATRIX: PermissionDefinition[] = [
  // Event Lifecycle & Settings
  {
    action: "event:read",
    category: "Event",
    label: "View Event Overview & Details",
    description: "Read basic event details, schedule overview, and activity",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: true, VOLUNTEER: true },
  },
  {
    action: "event:update",
    category: "Event",
    label: "Edit Event Details & Configuration",
    description: "Update event name, dates, location, visibility, and settings",
    roles: { OWNER: true, MANAGER: false, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "event:publish",
    category: "Event",
    label: "Publish Event",
    description: "Transition event status from DRAFT to PUBLISHED",
    roles: { OWNER: true, MANAGER: false, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "event:cancel",
    category: "Event",
    label: "Cancel Published Event",
    description: "Cancel an active published event",
    roles: { OWNER: true, MANAGER: false, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "event:delete",
    category: "Event",
    label: "Delete Draft Event",
    description: "Permanently delete an unpublished draft event",
    roles: { OWNER: true, MANAGER: false, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "event:customize",
    category: "Event",
    label: "Customize Branding & Colors",
    description: "Configure accent colors, theme mode, tagline, and banner URL",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Team Management
  {
    action: "team:manage",
    category: "Team",
    label: "Manage Team & Send Invites",
    description: "Invite team members, update member roles, revoke invites, or remove members",
    roles: { OWNER: true, MANAGER: false, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Tasks
  {
    action: "task:read",
    category: "Tasks",
    label: "View Tasks",
    description: "View event task list and progress metrics",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: true, VOLUNTEER: true },
  },
  {
    action: "task:create",
    category: "Tasks",
    label: "Create Tasks",
    description: "Add new tasks and assign team members",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "task:update",
    category: "Tasks",
    label: "Edit Tasks",
    description: "Modify task title, description, deadline, priority, and assignee",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "task:delete",
    category: "Tasks",
    label: "Delete Tasks",
    description: "Remove tasks from the event",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "task:status_change",
    category: "Tasks",
    label: "Change Task Status",
    description: "OWNER and MANAGER can update any task; VOLUNTEER only assigned tasks",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: "conditional" },
  },
  // Schedule
  {
    action: "schedule:read",
    category: "Schedule",
    label: "View Schedule / Agenda",
    description: "Read schedule timeline and session agenda",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: true, VOLUNTEER: true },
  },
  {
    action: "schedule:create",
    category: "Schedule",
    label: "Create Schedule Items",
    description: "Add new sessions or timeline items",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "schedule:update",
    category: "Schedule",
    label: "Edit Schedule Items",
    description: "Modify session times, speakers, and descriptions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "schedule:delete",
    category: "Schedule",
    label: "Delete Schedule Items",
    description: "Remove sessions from the schedule",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Guests & RSVPs
  {
    action: "guest:read",
    category: "Guests",
    label: "View Guest List & RSVPs",
    description: "View attendee contacts and RSVP confirmation status",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "guest:create",
    category: "Guests",
    label: "Add Guests",
    description: "Manually add guests to the invitation roster",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "guest:update",
    category: "Guests",
    label: "Edit Guest Details",
    description: "Update guest contact information, party size, and notes",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "guest:delete",
    category: "Guests",
    label: "Delete Guests",
    description: "Remove guests from the roster",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "guest:import",
    category: "Guests",
    label: "Import Guests via CSV",
    description: "Bulk import guest lists with formula sanitization",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "guest:invite",
    category: "Guests",
    label: "Send RSVP Invitations",
    description: "Trigger personalized RSVP links to guests",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  // Vendors & Budget
  {
    action: "vendor:read",
    category: "Vendors & Budget",
    label: "View Vendors",
    description: "Browse vendor directory and contact records",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "vendor:create",
    category: "Vendors & Budget",
    label: "Add Vendors",
    description: "Create new vendor pipeline entries",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "vendor:update",
    category: "Vendors & Budget",
    label: "Edit Vendors",
    description: "Update vendor pipeline status, services, and contracted amounts",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "vendor:delete",
    category: "Vendors & Budget",
    label: "Delete Vendors",
    description: "Remove vendors from the directory",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "budget:read",
    category: "Vendors & Budget",
    label: "View Budget & Expenses",
    description: "Inspect budget categories, total caps, and recorded expenses",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "budget:update",
    category: "Vendors & Budget",
    label: "Configure Budget Plans",
    description: "Update overall event budget and allocation caps",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "expense:create",
    category: "Vendors & Budget",
    label: "Log Expenses",
    description: "Record new out-of-pocket receipts and vendor disbursements",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "expense:update",
    category: "Vendors & Budget",
    label: "Edit Expenses",
    description: "Modify recorded expense amounts and categories",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "expense:delete",
    category: "Vendors & Budget",
    label: "Delete Expenses",
    description: "Remove recorded expenses",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Custom Forms
  {
    action: "form:read",
    category: "Forms",
    label: "View Custom Forms",
    description: "View custom registration and feedback forms",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "form:response_read",
    category: "Forms",
    label: "View Form Responses",
    description: "Read submitted questionnaire answers",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "form:create",
    category: "Forms",
    label: "Build Forms",
    description: "Create new forms and add custom fields",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "form:update",
    category: "Forms",
    label: "Edit Forms",
    description: "Modify form fields, titles, and descriptions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "form:delete",
    category: "Forms",
    label: "Delete Forms",
    description: "Remove forms and their submissions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "form:publish",
    category: "Forms",
    label: "Publish Forms",
    description: "Open forms for public submissions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "form:close",
    category: "Forms",
    label: "Close Forms",
    description: "Stop accepting submissions on a form",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "form:response_delete",
    category: "Forms",
    label: "Delete Form Responses",
    description: "Remove individual attendee questionnaire submissions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Documents & Attachments
  {
    action: "document:read",
    category: "Documents",
    label: "View Documents List",
    description: "FINANCE restricted to CONTRACT, INVOICE, and AGREEMENT categories",
    roles: { OWNER: true, MANAGER: true, FINANCE: "conditional", GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "document:download",
    category: "Documents",
    label: "Download Documents",
    description: "FINANCE restricted to CONTRACT, INVOICE, and AGREEMENT categories",
    roles: { OWNER: true, MANAGER: true, FINANCE: "conditional", GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "document:create",
    category: "Documents",
    label: "Upload Documents",
    description: "FINANCE restricted to CONTRACT, INVOICE, and AGREEMENT categories",
    roles: { OWNER: true, MANAGER: true, FINANCE: "conditional", GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "document:update",
    category: "Documents",
    label: "Edit Document Metadata",
    description: "Update document titles and classifications",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "document:delete",
    category: "Documents",
    label: "Delete Documents",
    description: "Permanently delete uploaded event files",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Tickets & Orders
  {
    action: "ticket:read",
    category: "Tickets",
    label: "View Ticket Types",
    description: "View configured admission passes and pricing tiers",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "order:read",
    category: "Tickets",
    label: "View Orders & Registrations",
    description: "Inspect attendee ticket purchases and confirmation records",
    roles: { OWNER: true, MANAGER: true, FINANCE: true, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "ticket:create",
    category: "Tickets",
    label: "Create Ticket Types",
    description: "Configure new free or paid admission tiers",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "ticket:update",
    category: "Tickets",
    label: "Edit Ticket Types",
    description: "Modify ticket type caps, sales windows, and descriptions",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "ticket:delete",
    category: "Tickets",
    label: "Delete Ticket Types",
    description: "Remove ticket tiers that have zero issued tickets",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Check-in (Phase 7A)
  {
    action: "checkin:tickets",
    category: "Check-in",
    label: "Scan & Check-in Ticket QR Passes",
    description: "Scan attendee QR codes with camera or type ticket codes at entry doors",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: true },
  },
  {
    action: "checkin:guests",
    category: "Check-in",
    label: "Search & Check-in Guest List",
    description: "Search RSVP roster and mark attendees as ATTENDED at the door",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: true, VOLUNTEER: false },
  },
  {
    action: "checkin:undo",
    category: "Check-in",
    label: "Undo Ticket Check-in",
    description: "Reset accidental ticket check-in back to VALID",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // AI Co-Pilot (Phase 8A)
  {
    action: "ai:use",
    category: "AI",
    label: "Generate AI Event Plan",
    description: "Use AI to generate event task, vendor, budget, and form recommendations",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Readiness & Smart Nudges (Phase 8B)
  {
    action: "readiness:use",
    category: "Co-Pilot",
    label: "Check Event Readiness & Fix Items",
    description: "Run readiness audits and generate fix items or timeline milestones",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "nudges:view",
    category: "Co-Pilot",
    label: "View Co-Pilot Smart Nudges",
    description: "View and dismiss time-sensitive event advice on the Control Center",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  // Templates & Discovery (Phase 9B)
  {
    action: "template:apply",
    category: "Templates",
    label: "Apply Template Plan",
    description: "Apply pre-built milestone tasks, vendor items, budget and forms from a template",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
  {
    action: "explore:manage",
    category: "Discovery",
    label: "Manage Explore Visibility",
    description: "Toggle listing status on the public Explore page",
    roles: { OWNER: true, MANAGER: true, FINANCE: false, GUEST_MANAGER: false, VOLUNTEER: false },
  },
];

/**
 * High-level grouped capability categories for the "What can each role do?" UI table.
 */
export interface GroupedRoleCapability {
  feature: string;
  category: string;
  roles: Record<EventRole, string>;
}

export const ROLE_CAPABILITIES_DISPLAY: GroupedRoleCapability[] = [
  {
    feature: "Event Details & Settings",
    category: "Event Management",
    roles: {
      OWNER: "Full control (edit, publish, cancel, delete)",
      MANAGER: "View & customize branding",
      FINANCE: "View only",
      GUEST_MANAGER: "View only",
      VOLUNTEER: "View only",
    },
  },
  {
    feature: "Team & Member Invites",
    category: "Event Management",
    roles: {
      OWNER: "Full control (invite, change roles, remove, revoke)",
      MANAGER: "No access",
      FINANCE: "No access",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Tasks & To-Dos",
    category: "Operations",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "View only",
      GUEST_MANAGER: "View only",
      VOLUNTEER: "View & change status on assigned tasks only",
    },
  },
  {
    feature: "Schedule & Agenda",
    category: "Operations",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "View only",
      GUEST_MANAGER: "View only",
      VOLUNTEER: "View only",
    },
  },
  {
    feature: "Guest List & RSVPs",
    category: "Attendees",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "No access",
      GUEST_MANAGER: "Full control (import, invite, edit)",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Vendors & Budget Plans",
    category: "Finances",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "Full control (contracts, expenses, budget)",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Custom Registration Forms",
    category: "Attendees",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "No access",
      GUEST_MANAGER: "View forms & responses",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Document Center",
    category: "Files",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "Contracts, Invoices, Agreements only",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Tickets & Orders",
    category: "Ticketing",
    roles: {
      OWNER: "Full control",
      MANAGER: "Full control",
      FINANCE: "View tiers & orders",
      GUEST_MANAGER: "View tiers & orders",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "QR Ticket Check-in",
    category: "Entry Door",
    roles: {
      OWNER: "Scan & type code",
      MANAGER: "Scan & type code",
      FINANCE: "No access",
      GUEST_MANAGER: "Scan & type code",
      VOLUNTEER: "Scan & type code",
    },
  },
  {
    feature: "Guest List Door Check-in",
    category: "Entry Door",
    roles: {
      OWNER: "Search & mark attended",
      MANAGER: "Search & mark attended",
      FINANCE: "No access",
      GUEST_MANAGER: "Search & mark attended",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Undo Ticket Check-in",
    category: "Entry Door",
    roles: {
      OWNER: "Allowed",
      MANAGER: "Allowed",
      FINANCE: "No access",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Event Readiness & Timeline",
    category: "Co-Pilot",
    roles: {
      OWNER: "Check score, fix missing items & create timeline",
      MANAGER: "Check score, fix missing items & create timeline",
      FINANCE: "No access",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
  {
    feature: "Explore Listing & Templates",
    category: "Discovery & Templates",
    roles: {
      OWNER: "Manage explore visibility & apply templates",
      MANAGER: "Manage explore visibility & apply templates",
      FINANCE: "No access",
      GUEST_MANAGER: "No access",
      VOLUNTEER: "No access",
    },
  },
];

export interface UserPermissionContext {
  id?: string;
  globalRole?: GlobalRole | "USER" | "ADMIN" | string | null;
  emailVerifiedAt?: Date | string | null;
  disabledAt?: Date | string | null;
}

export interface EventResourceContext {
  id?: string;
  ownerId?: string;
  status?: EventStatus | string;
  members?: Array<{ userId: string; role: EventRole | string }>;
  assigneeId?: string | null;
  event?: EventResourceContext;
  [key: string]: unknown;
}

/**
 * Resolves the user's role on an event based on ownerId and membership list.
 */
export function getUserEventRole(
  userId: string,
  resource?: EventResourceContext | null
): EventRole | null {
  if (!resource) return null;

  const ownerId = resource.ownerId || resource.event?.ownerId;
  if (ownerId && ownerId === userId) {
    return "OWNER";
  }

  const members = resource.members || resource.event?.members;
  if (members && Array.isArray(members)) {
    const member = members.find((m) => m.userId === userId);
    if (member) {
      return member.role as EventRole;
    }
  }

  return null;
}

function normalizeAction(action: Action): Action {
  switch (action as string) {
    case "guests:view":
      return "guest:read";
    case "tickets:view":
      return "ticket:read";
    case "forms:view":
      return "form:read";
    case "vendors:view":
      return "vendor:read";
    case "budget:view":
      return "budget:read";
    case "tasks:view":
      return "task:read";
    case "ai.use":
      return "ai:use";
    case "readiness.use":
      return "readiness:use";
    case "nudges.view":
      return "nudges:view";
    case "template.apply":
      return "template:apply";
    case "explore.manage":
      return "explore:manage";
    default:
      return action;
  }
}

/**
 * Look up action definition from the unified matrix.
 */
function getActionDefinition(action: Action): PermissionDefinition | undefined {
  const norm = normalizeAction(action);
  return ROLE_PERMISSIONS_MATRIX.find((p) => p.action === norm);
}

/**
 * Direct check whether a specific EventRole has permission for an action.
 */
export function canRole(role: EventRole, action: Action): boolean {
  return can(role, action);
}

/**
 * Evaluates whether a user can perform an action on a given resource.
 * Reads directly from ROLE_PERMISSIONS_MATRIX with contextual checks for:
 * - Direct EventRole string evaluation
 * - ADMIN global bypass
 * - Profile & event creation
 * - Status constraints (CANCELLED / DRAFT)
 * - Conditional assignee / document category rules
 */
export function can(
  user: UserPermissionContext | EventRole | null | undefined,
  action: Action,
  resource?: EventResourceContext | unknown
): boolean {
  if (!user) {
    return false;
  }

  // Direct EventRole string evaluation (e.g. can("OWNER", "guest:read"))
  if (typeof user === "string") {
    const definition = getActionDefinition(action);
    if (!definition) return false;
    const roleCapability = definition.roles[user as EventRole];
    return roleCapability === true || roleCapability === "conditional";
  }

  if (!user.id) {
    return false;
  }

  // Platform Administration Actions (strict gate: ADMIN role, verified email, enabled account)
  if (action.startsWith("admin:") || action.startsWith("admin.")) {
    const isEmailOk = user.emailVerifiedAt === undefined ? true : Boolean(user.emailVerifiedAt);
    return user.globalRole === "ADMIN" && isEmailOk && !user.disabledAt;
  }

  // Profile actions
  if (action === "profile:edit") {
    return true;
  }

  // Any authenticated user can initiate creating an event
  if (action === "event:create") {
    return true;
  }

  // Event & Task resource checks
  const eventResource = resource as EventResourceContext | undefined;
  if (eventResource) {
    const eventRole = getUserEventRole(user.id, eventResource);

    // Non-members have no access to event resources
    if (!eventRole) {
      return false;
    }

    const definition = getActionDefinition(action);
    if (!definition) {
      return false;
    }

    const roleCapability = definition.roles[eventRole];
    if (roleCapability === false || roleCapability === undefined) {
      return false;
    }

    // Contextual checks for specific actions:
    if (action === "event:cancel") {
      const status = eventResource.status || eventResource.event?.status;
      return eventRole === "OWNER" && status === "PUBLISHED";
    }

    if (action === "event:delete") {
      const status = eventResource.status || eventResource.event?.status;
      return eventRole === "OWNER" && (!status || status === "DRAFT");
    }

    // Quick task status change conditional check for VOLUNTEER
    if (action === "task:status_change") {
      if (eventRole === "OWNER" || eventRole === "MANAGER") {
        return true;
      }
      if (eventRole === "VOLUNTEER") {
        const assigneeId =
          eventResource.assigneeId ||
          (eventResource as { task?: { assigneeId?: string | null } }).task?.assigneeId;
        return assigneeId === user.id;
      }
      return false;
    }

    // Document category check for FINANCE
    if (
      action === "document:create" ||
      action === "document:read" ||
      action === "document:download" ||
      action === "document:update" ||
      action === "document:delete"
    ) {
      if (eventRole === "OWNER" || eventRole === "MANAGER") {
        return true;
      }
      if (eventRole === "FINANCE") {
        if (action === "document:update" || action === "document:delete") {
          return false;
        }
        const category =
          (eventResource as { category?: DocumentCategory })?.category ||
          (eventResource as { document?: { category?: DocumentCategory } })?.document?.category;
        const financeCategories: (DocumentCategory | string)[] = ["CONTRACT", "INVOICE", "AGREEMENT"];
        if (action === "document:create") {
          return !category || financeCategories.includes(category);
        }
        if (action === "document:download") {
          return !!category && financeCategories.includes(category);
        }
        if (action === "document:read") {
          return !category || financeCategories.includes(category);
        }
      }
      return false;
    }

    // Role is granted in matrix
    return true;
  }

  // Default deny
  return false;
}

/**
 * Server-side helper that enforces an authenticated user session.
 * If the user is unauthenticated, redirects them to /login.
 * Returns the authenticated user object.
 */
export async function requireUser() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  // Verify that account is active and not disabled
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      globalRole: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  if (!dbUser || dbUser.disabledAt) {
    redirect("/login?error=AccountDisabled");
  }

  return {
    ...session.user,
    globalRole: dbUser.globalRole,
    emailVerifiedAt: dbUser.emailVerifiedAt,
    disabledAt: dbUser.disabledAt,
  };
}

/**
 * Server-side guard for the platform administration panel (/admin).
 * Strictly requires ADMIN globalRole, verified email, and enabled account.
 * Everyone else (logged-out, unverified, non-admin, disabled admin) gets a generic 404 (notFound()).
 */
export async function requireAdmin() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      globalRole: true,
      emailVerifiedAt: true,
      disabledAt: true,
    },
  });

  if (
    !dbUser ||
    dbUser.globalRole !== "ADMIN" ||
    !dbUser.emailVerifiedAt ||
    dbUser.disabledAt
  ) {
    notFound();
  }

  return dbUser;
}

/**
 * Helper to fetch an event and verify that the user is an event member.
 * Returns the event, role, and member record if authorized, or throws an error.
 */
export async function requireEventMember(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      category: true,
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  const role = getUserEventRole(userId, event);
  if (!role) {
    throw new Error("Unauthorized: You do not have access to this event.");
  }

  const member = event.members.find((m) => m.userId === userId);

  return { event, role, member };
}

/**
 * Helper to fetch an event and verify that the user is its OWNER.
 * Returns the event if authorized, or throws an error.
 */
export async function requireEventOwner(eventId: string, userId: string) {
  const { event, role } = await requireEventMember(eventId, userId);

  if (role !== "OWNER") {
    throw new Error("Unauthorized: You do not own this event.");
  }

  return event;
}
