"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { hashToken, generateRawToken } from "@/lib/tokens";
import { sendGuestInvitationEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  guestCreateSchema,
  guestUpdateSchema,
  guestAttendanceSchema,
  parseAndValidateCsv,
  rsvpPersonalSchema,
  rsvpJoinSchema,
  GuestCreateInput,
  GuestUpdateInput,
  RsvpPersonalInput,
  RsvpJoinInput,
  checkCapacityAvailable,
} from "./schemas";
import { computeEventOccupancy } from "@/features/tickets/validation";
import { GuestStatus, GuestSource } from "@prisma/client";
import { dispatchNotification } from "@/features/notifications/service";

function getAppBaseUrl(): string {
  return process.env.NEXTAUTH_URL || process.env.APP_URL || "http://localhost:3000";
}

/**
 * Creates a single guest manually.
 */
export async function createGuestAction(input: GuestCreateInput) {
  const parsed = guestCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Validation error" };
  }

  const user = await requireUser();
  const event = await prisma.event.findUnique({
    where: { id: parsed.data.eventId },
    include: { members: true },
  });

  if (!event) {
    return { success: false, error: "Event not found" };
  }

  if (!can(user, "guest:create", event)) {
    return { success: false, error: "Unauthorized: You do not have permission to manage guests for this event." };
  }

  const normalizedEmail = parsed.data.email ? parsed.data.email.trim().toLowerCase() : null;

  // Case-insensitive duplicate email check within the same event
  if (normalizedEmail) {
    const existing = await prisma.guest.findFirst({
      where: {
        eventId: event.id,
        email: { equals: normalizedEmail, mode: "insensitive" },
      },
    });

    if (existing) {
      return { success: false, error: `A guest with email '${normalizedEmail}' already exists in this event.` };
    }
  }

  const guest = await prisma.guest.create({
    data: {
      eventId: event.id,
      name: parsed.data.name.trim(),
      email: normalizedEmail,
      phone: parsed.data.phone ? parsed.data.phone.trim() : null,
      partySize: parsed.data.partySize,
      notes: parsed.data.notes ? parsed.data.notes.trim() : null,
      status: parsed.data.status,
      source: GuestSource.MANUAL,
      createdById: user.id,
    },
  });

  revalidatePath(`/dashboard/events/${event.id}`);
  revalidatePath(`/dashboard/events/${event.id}/guests`);

  return { success: true, guestId: guest.id };
}

/**
 * Updates an existing guest.
 */
export async function updateGuestAction(input: GuestUpdateInput) {
  const parsed = guestUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Validation error" };
  }

  const user = await requireUser();
  const guest = await prisma.guest.findUnique({
    where: { id: parsed.data.id },
    include: { event: { include: { members: true } } },
  });

  if (!guest || guest.eventId !== parsed.data.eventId) {
    return { success: false, error: "Guest not found" };
  }

  if (!can(user, "guest:update", guest.event)) {
    return { success: false, error: "Unauthorized: You cannot update guests for this event." };
  }

  const normalizedEmail = parsed.data.email ? parsed.data.email.trim().toLowerCase() : null;

  if (normalizedEmail) {
    const duplicate = await prisma.guest.findFirst({
      where: {
        eventId: guest.eventId,
        id: { not: guest.id },
        email: { equals: normalizedEmail, mode: "insensitive" },
      },
    });

    if (duplicate) {
      return { success: false, error: `Another guest with email '${normalizedEmail}' already exists in this event.` };
    }
  }

  await prisma.guest.update({
    where: { id: guest.id },
    data: {
      name: parsed.data.name.trim(),
      email: normalizedEmail,
      phone: parsed.data.phone ? parsed.data.phone.trim() : null,
      partySize: parsed.data.partySize,
      notes: parsed.data.notes ? parsed.data.notes.trim() : null,
      status: parsed.data.status,
    },
  });

  revalidatePath(`/dashboard/events/${guest.eventId}`);
  revalidatePath(`/dashboard/events/${guest.eventId}/guests`);

  return { success: true };
}

/**
 * Deletes a guest and logs an audit record.
 */
export async function deleteGuestAction(guestId: string, eventId: string) {
  const user = await requireUser();
  const guest = await prisma.guest.findUnique({
    where: { id: guestId },
    include: { event: { include: { members: true } } },
  });

  if (!guest || guest.eventId !== eventId) {
    return { success: false, error: "Guest not found" };
  }

  if (!can(user, "guest:delete", guest.event)) {
    return { success: false, error: "Unauthorized: You cannot delete guests for this event." };
  }

  await prisma.guest.delete({
    where: { id: guestId },
  });

  // Strict personal data protection: only non-personal metadata
  await logAuditEvent(
    user.id,
    "GUEST_DELETED",
    "GUEST",
    guestId,
    {
      eventId,
      partySize: guest.partySize,
      source: guest.source,
      status: guest.status,
    }
  );

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return { success: true };
}

/**
 * Quick attendance toggle (ATTENDED or NO_SHOW).
 */
export async function updateGuestAttendanceAction(guestId: string, eventId: string, status: "ATTENDED" | "NO_SHOW") {
  const parsed = guestAttendanceSchema.safeParse({ id: guestId, eventId, status });
  if (!parsed.success) {
    return { success: false, error: "Invalid status parameters" };
  }

  const user = await requireUser();
  const guest = await prisma.guest.findUnique({
    where: { id: guestId },
    include: { event: { include: { members: true } } },
  });

  if (!guest || guest.eventId !== eventId) {
    return { success: false, error: "Guest not found" };
  }

  if (!can(user, "guest:update", guest.event)) {
    return { success: false, error: "Unauthorized: You cannot mark attendance for this event." };
  }

  const now = new Date();
  await prisma.guest.update({
    where: { id: guestId },
    data: {
      status,
      attendedAt: status === "ATTENDED" ? now : null,
    },
  });

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return { success: true };
}

/**
 * Imports guests from raw CSV content.
 */
export async function importGuestsCsvAction(eventId: string, csvContent: string) {
  const user = await requireUser();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: true },
  });

  if (!event) {
    return { success: false, error: "Event not found" };
  }

  if (!can(user, "guest:import", event)) {
    return { success: false, error: "Unauthorized: You cannot import guests for this event." };
  }

  if (Buffer.byteLength(csvContent, "utf8") > 1_048_576) {
    return { success: false, error: "CSV file exceeds maximum size limit of 1MB." };
  }

  let parseResult;
  try {
    parseResult = parseAndValidateCsv(csvContent);
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to parse CSV file." };
  }

  // Fetch existing emails for duplicate checking
  const existingGuests = await prisma.guest.findMany({
    where: { eventId, email: { not: null } },
    select: { email: true },
  });

  const existingEmailSet = new Set(
    existingGuests.map((g) => (g.email ? g.email.toLowerCase() : "")).filter(Boolean)
  );

  const toInsert: Array<{
    eventId: string;
    name: string;
    email: string | null;
    phone: string | null;
    partySize: number;
    notes: string | null;
    source: GuestSource;
    createdById: string;
  }> = [];

  let skippedDuplicates = parseResult.duplicatesInFile;

  for (const row of parseResult.validRows) {
    if (row.email && existingEmailSet.has(row.email.toLowerCase())) {
      skippedDuplicates++;
      parseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Email '${row.email}' already exists in this event.`,
        name: row.name,
        email: row.email,
      });
      continue;
    }

    if (row.email) {
      existingEmailSet.add(row.email.toLowerCase());
    }

    toInsert.push({
      eventId,
      name: row.name,
      email: row.email ? row.email.toLowerCase() : null,
      phone: row.phone,
      partySize: row.partySize,
      notes: row.notes,
      source: GuestSource.CSV,
      createdById: user.id,
    });
  }

  if (toInsert.length > 0) {
    await prisma.guest.createMany({
      data: toInsert,
    });
  }

  // Write audit log (count only, NO personal data)
  await logAuditEvent(
    user.id,
    "GUESTS_IMPORTED",
    "EVENT",
    eventId,
    {
      importedCount: toInsert.length,
      skippedDuplicateCount: skippedDuplicates,
      invalidRowCount: parseResult.invalidRows.length,
      totalRowsProcessed: parseResult.totalParsed,
    }
  );

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return {
    success: true,
    importedCount: toInsert.length,
    skippedDuplicates,
    invalidRows: parseResult.invalidRows,
  };
}

/**
 * Generates or regenerates a personal RSVP link for a single guest.
 * Returns the full raw link only at generation time.
 */
export async function generateGuestInviteLinkAction(guestId: string, eventId: string) {
  const user = await requireUser();
  const guest = await prisma.guest.findUnique({
    where: { id: guestId },
    include: { event: { include: { members: true } } },
  });

  if (!guest || guest.eventId !== eventId) {
    return { success: false, error: "Guest not found" };
  }

  if (!can(user, "guest:invite", guest.event)) {
    return { success: false, error: "Unauthorized: You cannot invite guests for this event." };
  }

  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);

  await prisma.guest.update({
    where: { id: guestId },
    data: {
      inviteTokenHash: tokenHash,
      invitedAt: guest.invitedAt || new Date(),
    },
  });

  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return {
    success: true,
    inviteUrl: `${getAppBaseUrl()}/rsvp/${rawToken}`,
  };
}

/**
 * Sends invite email for a single guest.
 */
export async function sendSingleGuestInviteAction(guestId: string, eventId: string) {
  const user = await requireUser();
  const guest = await prisma.guest.findUnique({
    where: { id: guestId },
    include: { event: { include: { members: true } } },
  });

  if (!guest || guest.eventId !== eventId) {
    return { success: false, error: "Guest not found" };
  }

  if (!can(user, "guest:invite", guest.event)) {
    return { success: false, error: "Unauthorized: You cannot invite guests for this event." };
  }

  if (!guest.email) {
    return { success: false, error: "Cannot send email invitation: guest has no email address." };
  }

  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);

  await prisma.guest.update({
    where: { id: guestId },
    data: {
      inviteTokenHash: tokenHash,
      invitedAt: new Date(),
    },
  });

  // Simulated email send (prints to console)
  await sendGuestInvitationEmail(guest.email, guest.name, guest.event.name, rawToken);

  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return { success: true };
}

/**
 * Sends invitations to all guests in the event who have an email and have not yet been invited.
 * Rate limited to 5 bulk actions per minute.
 */
export async function sendBulkGuestInvitesAction(eventId: string) {
  const user = await requireUser();
  const rateLimitKey = `bulk-invite:${user.id}:${eventId}`;
  const rateLimit = await checkRateLimit(rateLimitKey, 5, 60_000);

  if (!rateLimit.success) {
    return { success: false, error: "Too many bulk invite requests. Please try again in 1 minute." };
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: true },
  });

  if (!event) {
    return { success: false, error: "Event not found" };
  }

  if (!can(user, "guest:invite", event)) {
    return { success: false, error: "Unauthorized: You cannot invite guests for this event." };
  }

  const totalUninvited = await prisma.guest.count({
    where: {
      eventId,
      status: GuestStatus.INVITED,
      invitedAt: null,
    },
  });

  const uninvitedGuests = await prisma.guest.findMany({
    where: {
      eventId,
      status: GuestStatus.INVITED,
      invitedAt: null,
    },
    take: 50,
  });

  let sentCount = 0;
  let skippedNoEmailCount = 0;

  for (const guest of uninvitedGuests) {
    if (!guest.email) {
      skippedNoEmailCount++;
      continue;
    }

    const rawToken = generateRawToken();
    const tokenHash = hashToken(rawToken);

    await prisma.guest.update({
      where: { id: guest.id },
      data: {
        inviteTokenHash: tokenHash,
        invitedAt: new Date(),
      },
    });

    await sendGuestInvitationEmail(guest.email, guest.name, event.name, rawToken);
    sentCount++;
  }

  const remainingCount = Math.max(0, totalUninvited - uninvitedGuests.length);

  // Audit log bulk invite (count only, NO personal data!)
  await logAuditEvent(
    user.id,
    "BULK_INVITES_SENT",
    "EVENT",
    eventId,
    {
      sentCount,
      skippedNoEmailCount,
      batchSize: uninvitedGuests.length,
      remainingCount,
    }
  );

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return {
    success: true,
    sentCount,
    skippedNoEmailCount,
    remainingCount,
  };
}

/**
 * Toggles the general RSVP link on the event settings tab.
 */
export async function toggleEventRsvpAction(eventId: string, enabled: boolean) {
  const user = await requireUser();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: true },
  });

  if (!event) {
    return { success: false, error: "Event not found" };
  }

  if (!can(user, "event:update", event)) {
    return { success: false, error: "Unauthorized: Only the event owner can modify RSVP settings." };
  }

  let rsvpTokenHash = event.rsvpTokenHash;
  let rawToken: string | null = null;

  if (enabled && !rsvpTokenHash) {
    rawToken = generateRawToken();
    rsvpTokenHash = hashToken(rawToken);
  }

  await prisma.event.update({
    where: { id: eventId },
    data: {
      rsvpEnabled: enabled,
      rsvpTokenHash,
    },
  });

  revalidatePath(`/dashboard/events/${eventId}/settings`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);

  return {
    success: true,
    rsvpEnabled: enabled,
    joinUrl: rawToken ? `${getAppBaseUrl()}/join/${rawToken}` : null,
  };
}

/**
 * Regenerates the general RSVP token.
 */
export async function regenerateGeneralRsvpTokenAction(eventId: string) {
  const user = await requireUser();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: true },
  });

  if (!event) {
    return { success: false, error: "Event not found" };
  }

  if (!can(user, "event:update", event)) {
    return { success: false, error: "Unauthorized: Only the event owner can modify RSVP settings." };
  }

  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);

  await prisma.event.update({
    where: { id: eventId },
    data: {
      rsvpEnabled: true,
      rsvpTokenHash: tokenHash,
    },
  });

  revalidatePath(`/dashboard/events/${eventId}/settings`);

  return {
    success: true,
    joinUrl: `${getAppBaseUrl()}/join/${rawToken}`,
  };
}

/**
 * PUBLIC: Responds to a personal RSVP invitation (/rsvp/[token]).
 */
export async function respondToPersonalRsvpAction(input: RsvpPersonalInput, clientIp: string) {
  // Rate limit public attempts (20 / min per IP)
  const rateLimit = await checkRateLimit(`rsvp-personal:${clientIp}`, 20, 60_000);
  if (!rateLimit.success) {
    return { success: false, error: "Too many attempts. Please try again shortly." };
  }

  const parsed = rsvpPersonalSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid input" };
  }

  const tokenHash = hashToken(parsed.data.token);
  const guest = await prisma.guest.findUnique({
    where: { inviteTokenHash: tokenHash },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          startsAt: true,
          endsAt: true,
          venueName: true,
          address: true,
          meetingUrl: true,
          maxCapacity: true,
          status: true,
          suspendedAt: true,
        },
      },
    },
  });

  // Generic security response: never reveal event/token details if not matched
  if (!guest || !guest.event) {
    return { success: false, error: "Invalid or expired invitation link." };
  }

  if (guest.event.suspendedAt) {
    return { success: false, error: "This event is currently unavailable. RSVPs are paused." };
  }

  // Capacity enforcement when confirming (shared occupancy across guests and tickets)
  if (parsed.data.status === GuestStatus.CONFIRMED && guest.event.maxCapacity) {
    const existingGuests = await prisma.guest.findMany({
      where: {
        eventId: guest.event.id,
        id: { not: guest.id },
        status: { in: [GuestStatus.CONFIRMED, GuestStatus.REGISTERED, GuestStatus.ATTENDED] },
      },
      select: { partySize: true },
    });

    const otherHeadcount = existingGuests.reduce((acc, g) => acc + (g.partySize || 1), 0);
    // Phase 6A: Include completed ticket orders in shared capacity
    // TODO (Phase 6B): PENDING ticket orders must also hold capacity
    const ticketsCount = await prisma.ticket.count({
      where: { eventId: guest.event.id, status: { not: "CANCELLED" } },
    });
    const currentOccupancy = computeEventOccupancy(otherHeadcount, ticketsCount);
    const capacityCheck = checkCapacityAvailable(currentOccupancy, parsed.data.partySize, guest.event.maxCapacity);

    if (!capacityCheck.allowed) {
      return { success: false, error: "Event is full. Maximum attendee capacity has been reached." };
    }
  }

  const updated = await prisma.guest.update({
    where: { id: guest.id },
    data: {
      status: parsed.data.status,
      partySize: parsed.data.partySize,
      notes: parsed.data.notes ? parsed.data.notes.trim() : guest.notes,
      respondedAt: new Date(),
    },
  });

  void dispatchNotification("GUEST_RSVP_CHANGED", {
    eventId: guest.event.id,
    eventName: guest.event.name,
    status: updated.status,
    partySize: updated.partySize || 1,
  });

  return {
    success: true,
    guestStatus: updated.status,
    meetingUrl: updated.status === GuestStatus.CONFIRMED ? guest.event.meetingUrl : null,
  };
}

/**
 * PUBLIC: General event registration via RSVP join link (/join/[token]).
 */
export async function registerViaGeneralJoinAction(input: RsvpJoinInput, clientIp: string) {
  // Rate limit public join requests (20 / min per IP)
  const rateLimit = await checkRateLimit(`rsvp-join:${clientIp}`, 20, 60_000);
  if (!rateLimit.success) {
    return { success: false, error: "Too many attempts. Please try again shortly." };
  }

  const parsed = rsvpJoinSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid input" };
  }

  const tokenHash = hashToken(parsed.data.token);
  const event = await prisma.event.findUnique({
    where: { rsvpTokenHash: tokenHash },
    select: {
      id: true,
      name: true,
      startsAt: true,
      endsAt: true,
      venueName: true,
      address: true,
      maxCapacity: true,
      status: true,
      suspendedAt: true,
      rsvpEnabled: true,
    },
  });

  // Only works when rsvpEnabled is true, event is PUBLISHED, and not suspended
  if (!event || !event.rsvpEnabled || event.status !== "PUBLISHED" || event.suspendedAt) {
    return { success: false, error: "Registration link is not available." };
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  // Find existing guest by email if any
  const existingGuest = await prisma.guest.findFirst({
    where: {
      eventId: event.id,
      email: { equals: normalizedEmail, mode: "insensitive" },
    },
  });

  // Capacity enforcement (shared occupancy across guests and tickets)
  if (event.maxCapacity) {
    const existingConfirmed = await prisma.guest.findMany({
      where: {
        eventId: event.id,
        id: existingGuest ? { not: existingGuest.id } : undefined,
        status: { in: [GuestStatus.CONFIRMED, GuestStatus.REGISTERED, GuestStatus.ATTENDED] },
      },
      select: { partySize: true },
    });

    const currentHeadcount = existingConfirmed.reduce((sum, g) => sum + (g.partySize || 1), 0);
    // Phase 6A: Include completed ticket orders in shared capacity
    // TODO (Phase 6B): PENDING ticket orders must also hold capacity
    const ticketsCount = await prisma.ticket.count({
      where: { eventId: event.id, status: { not: "CANCELLED" } },
    });
    const currentOccupancy = computeEventOccupancy(currentHeadcount, ticketsCount);
    const capacityCheck = checkCapacityAvailable(currentOccupancy, parsed.data.partySize, event.maxCapacity);

    if (!capacityCheck.allowed) {
      return { success: false, error: "Event is full. Maximum attendee capacity has been reached." };
    }
  }

  if (existingGuest) {
    await prisma.guest.update({
      where: { id: existingGuest.id },
      data: {
        name: parsed.data.name.trim(),
        phone: parsed.data.phone ? parsed.data.phone.trim() : existingGuest.phone,
        partySize: parsed.data.partySize,
        notes: parsed.data.notes ? parsed.data.notes.trim() : existingGuest.notes,
        status: GuestStatus.REGISTERED,
        respondedAt: new Date(),
      },
    });
  } else {
    await prisma.guest.create({
      data: {
        eventId: event.id,
        name: parsed.data.name.trim(),
        email: normalizedEmail,
        phone: parsed.data.phone ? parsed.data.phone.trim() : null,
        partySize: parsed.data.partySize,
        notes: parsed.data.notes ? parsed.data.notes.trim() : null,
        status: GuestStatus.REGISTERED,
        source: GuestSource.RSVP_LINK,
        respondedAt: new Date(),
      },
    });
  }

  void dispatchNotification("NEW_GUEST_REGISTERED", {
    eventId: event.id,
    eventName: event.name,
    count: parsed.data.partySize || 1,
  });

  if (event.maxCapacity) {
    // Check if occupancy reaches 90%
    void (async () => {
      try {
        const [confirmedGuests, ticketCount] = await Promise.all([
          prisma.guest.findMany({
            where: {
              eventId: event.id,
              status: { in: [GuestStatus.CONFIRMED, GuestStatus.REGISTERED, GuestStatus.ATTENDED] },
            },
            select: { partySize: true },
          }),
          prisma.ticket.count({
            where: { eventId: event.id, status: { not: "CANCELLED" } },
          }),
        ]);
        const totalHeadcount = confirmedGuests.reduce((sum, g) => sum + (g.partySize || 1), 0) + ticketCount;
        const percentage = Math.round((totalHeadcount / (event.maxCapacity || 1)) * 100);
        if (percentage >= 90) {
          await dispatchNotification("CAPACITY_NEARLY_FULL", {
            eventId: event.id,
            eventName: event.name,
            percentage,
            dedupeKey: `capacity-90:${event.id}`,
          });
        }
      } catch (err) {
        logger.warn("[guests/join] Capacity check non-fatal error", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
  }

  return { success: true };
}
