"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import {
  CheckInTicketSchema,
  UndoCheckInSchema,
  SearchGuestsSchema,
  CheckInGuestSchema,
  checkEventDayStatus,
  isValidTicketCode,
} from "./schemas";

// In-memory rate limiting map for check-in scans per user (120 scans / min)
const checkInRateLimitMap = new Map<string, { count: number; resetAt: number }>();

function isCheckInRateLimited(userId: string): boolean {
  const now = Date.now();
  const record = checkInRateLimitMap.get(userId);
  if (!record || now > record.resetAt) {
    checkInRateLimitMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (record.count >= 120) {
    return true;
  }
  record.count += 1;
  return false;
}

export type CheckInStatus =
  | "SUCCESS"
  | "USED"
  | "CANCELLED"
  | "NOT_FOUND"
  | "EVENT_CANCELLED"
  | "FORBIDDEN"
  | "RATE_LIMITED";

export interface CheckInTicketResult {
  status: CheckInStatus;
  message: string;
  ticketId?: string;
  holderName?: string;
  ticketTypeName?: string;
  shortCode?: string;
  checkedInAt?: Date;
  staffName?: string;
  isNotTodayWarning?: boolean;
}

/**
 * Checks in an attendee ticket by code.
 * Available to OWNER, MANAGER, GUEST_MANAGER, and VOLUNTEER.
 */
export async function checkInTicketAction(
  eventId: string,
  rawCode: string
): Promise<CheckInTicketResult> {
  try {
    const sessionUser = await requireUser();

    // Check rate limit per user
    if (isCheckInRateLimited(sessionUser.id)) {
      return {
        status: "RATE_LIMITED",
        message: "Scanning rate limit exceeded. Please wait a moment before trying again.",
      };
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        members: {
          select: { userId: true, role: true },
        },
      },
    });

    if (!event) {
      return {
        status: "NOT_FOUND",
        message: "Event not found",
      };
    }

    if (!can(sessionUser, "checkin:tickets", event)) {
      return {
        status: "FORBIDDEN",
        message: "Unauthorized: You do not have permission to check in tickets.",
      };
    }

    // Event cancellation or suspension blocks check-in
    if (event.status === "CANCELLED" || event.suspendedAt) {
      return {
        status: "EVENT_CANCELLED",
        message: event.suspendedAt
          ? "This event is suspended by platform administrators. Check-in is blocked."
          : "This event has been cancelled. Check-in is blocked.",
      };
    }

    const dayStatus = checkEventDayStatus(event);
    const cleanCode = (rawCode || "").trim();

    // Reject invalid ticket code formats before touching the database
    if (!isValidTicketCode(cleanCode)) {
      return {
        status: "NOT_FOUND",
        message: "Ticket not valid for this event",
      };
    }

    // Validate with Zod schema
    const parsed = CheckInTicketSchema.safeParse({ eventId, code: cleanCode });
    if (!parsed.success) {
      return {
        status: "NOT_FOUND",
        message: "Ticket not valid for this event",
      };
    }

    // Look up ticket by code and eventId
    const ticket = await prisma.ticket.findUnique({
      where: { code: cleanCode },
      include: {
        ticketType: { select: { id: true, name: true } },
        checkedInBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (!ticket || ticket.eventId !== eventId) {
      return {
        status: "NOT_FOUND",
        message: "Ticket not valid for this event",
      };
    }

    if (ticket.status === "CANCELLED") {
      return {
        status: "CANCELLED",
        message: "Ticket cancelled",
        holderName: ticket.holderName,
        ticketTypeName: ticket.ticketType.name,
        shortCode: ticket.code.slice(0, 8).toUpperCase(),
      };
    }

    if (ticket.status === "USED") {
      return {
        status: "USED",
        message: "Already checked in",
        holderName: ticket.holderName,
        ticketTypeName: ticket.ticketType.name,
        shortCode: ticket.code.slice(0, 8).toUpperCase(),
        checkedInAt: ticket.checkedInAt || undefined,
        staffName: ticket.checkedInBy?.name || "Staff member",
      };
    }

    // Atomic conditional write: update only where status is still VALID
    const now = new Date();
    const updateResult = await prisma.ticket.updateMany({
      where: {
        id: ticket.id,
        status: "VALID",
      },
      data: {
        status: "USED",
        checkedInAt: now,
        checkedInById: sessionUser.id,
      },
    });

    // If another concurrent scan won the race
    if (updateResult.count === 0) {
      const freshTicket = await prisma.ticket.findUnique({
        where: { id: ticket.id },
        include: {
          checkedInBy: { select: { name: true } },
        },
      });

      return {
        status: "USED",
        message: "Already checked in",
        holderName: ticket.holderName,
        ticketTypeName: ticket.ticketType.name,
        shortCode: ticket.code.slice(0, 8).toUpperCase(),
        checkedInAt: freshTicket?.checkedInAt || undefined,
        staffName: freshTicket?.checkedInBy?.name || "Staff member",
      };
    }

    return {
      status: "SUCCESS",
      message: "Checked in",
      ticketId: ticket.id,
      holderName: ticket.holderName,
      ticketTypeName: ticket.ticketType.name,
      shortCode: ticket.code.slice(0, 8).toUpperCase(),
      checkedInAt: now,
      isNotTodayWarning: dayStatus.isNotToday,
    };
  } catch (err: unknown) {
    return {
      status: "NOT_FOUND",
      message: err instanceof Error ? err.message : "Ticket check-in failed",
    };
  }
}

/**
 * Undoes a ticket check-in.
 * Restricted to OWNER and MANAGER only.
 */
export async function undoTicketCheckInAction(
  eventId: string,
  ticketId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireUser();
    UndoCheckInSchema.parse({ eventId, ticketId });

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        members: { select: { userId: true, role: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "checkin:undo", event)) {
      return { success: false, error: "Unauthorized: Only Owner or Manager can undo check-ins." };
    }

    const ticket = await prisma.ticket.findFirst({
      where: { id: ticketId, eventId },
    });

    if (!ticket) {
      return { success: false, error: "Ticket not found" };
    }

    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: "VALID",
        checkedInAt: null,
        checkedInById: null,
      },
    });

    // Audit log (Ticket ID only — never log attendee names or ticket codes)
    await prisma.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "ticket.checkin_undone",
        entityType: "Ticket",
        entityId: ticket.id,
        metadata: {
          eventId,
        },
      },
    });

    try {
      revalidatePath(`/dashboard/events/${eventId}/checkin`);
    } catch {}

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to undo check-in",
    };
  }
}

export interface GuestCheckInItem {
  id: string;
  name: string;
  partySize: number;
  status: string;
  attendedAt?: Date | null;
}

/**
 * Searches the guest list for door check-in.
 * Restricted to OWNER, MANAGER, and GUEST_MANAGER only.
 * Exposes strictly name, partySize, status, attendedAt.
 */
export async function searchCheckInGuestsAction(
  eventId: string,
  query: string
): Promise<{ success: boolean; error?: string; guests?: GuestCheckInItem[] }> {
  try {
    const sessionUser = await requireUser();
    const validated = SearchGuestsSchema.parse({ eventId, query });

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        members: { select: { userId: true, role: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "checkin:guests", event)) {
      return { success: false, error: "Unauthorized: Guest list check-in access denied." };
    }

    const trimmed = validated.query.trim();

    const guests = await prisma.guest.findMany({
      where: {
        eventId,
        OR: [
          { name: { contains: trimmed, mode: "insensitive" } },
          { email: { contains: trimmed, mode: "insensitive" } },
          { phone: { contains: trimmed } },
        ],
      },
      select: {
        id: true,
        name: true,
        partySize: true,
        status: true,
        attendedAt: true,
      },
      orderBy: { name: "asc" },
      take: 20,
    });

    return {
      success: true,
      guests,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to search guests",
    };
  }
}

/**
 * Marks a guest as ATTENDED at the door.
 */
export async function checkInGuestAction(
  eventId: string,
  guestId: string
): Promise<{ success: boolean; error?: string; guest?: GuestCheckInItem }> {
  try {
    const sessionUser = await requireUser();
    CheckInGuestSchema.parse({ eventId, guestId });

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        members: { select: { userId: true, role: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "checkin:guests", event)) {
      return { success: false, error: "Unauthorized: Guest check-in access denied." };
    }

    if (event.status === "CANCELLED" || event.suspendedAt) {
      return {
        success: false,
        error: event.suspendedAt
          ? "This event is suspended by platform administrators. Check-in is blocked."
          : "This event has been cancelled. Check-in is blocked.",
      };
    }

    const guest = await prisma.guest.findFirst({
      where: { id: guestId, eventId },
    });

    if (!guest) {
      return { success: false, error: "Guest not found" };
    }

    const now = new Date();
    const updated = await prisma.guest.update({
      where: { id: guest.id },
      data: {
        status: "ATTENDED",
        attendedAt: now,
      },
      select: {
        id: true,
        name: true,
        partySize: true,
        status: true,
        attendedAt: true,
      },
    });

    return {
      success: true,
      guest: updated,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to check in guest",
    };
  }
}

export interface CheckInCounters {
  totalTickets: number;
  checkedInTickets: number;
  attendedGuests: number;
  recentCheckIns: Array<{
    id: string;
    holderName: string;
    ticketTypeName: string;
    checkedInAt: Date | null;
    staffName: string;
  }>;
}

/**
 * Fetches live counters and recent 20 check-ins for the check-in dashboard.
 */
export async function getCheckInCountersAction(
  eventId: string
): Promise<{ success: boolean; error?: string; data?: CheckInCounters }> {
  try {
    const sessionUser = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        members: { select: { userId: true, role: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(sessionUser, "checkin:tickets", event)) {
      return { success: false, error: "Unauthorized: Check-in access denied." };
    }

    const [totalTickets, checkedInTickets, attendedGuests, recentTickets] = await Promise.all([
      prisma.ticket.count({
        where: {
          eventId,
          status: { not: "CANCELLED" },
        },
      }),
      prisma.ticket.count({
        where: {
          eventId,
          status: "USED",
        },
      }),
      prisma.guest.count({
        where: {
          eventId,
          status: "ATTENDED",
        },
      }),
      prisma.ticket.findMany({
        where: {
          eventId,
          status: "USED",
        },
        orderBy: { checkedInAt: "desc" },
        take: 20,
        select: {
          id: true,
          holderName: true,
          checkedInAt: true,
          ticketType: { select: { name: true } },
          checkedInBy: { select: { name: true, email: true } },
        },
      }),
    ]);

    return {
      success: true,
      data: {
        totalTickets,
        checkedInTickets,
        attendedGuests,
        recentCheckIns: recentTickets.map((t) => ({
          id: t.id,
          holderName: t.holderName,
          ticketTypeName: t.ticketType.name,
          checkedInAt: t.checkedInAt,
          staffName: t.checkedInBy?.name || "Staff member",
        })),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to fetch counters",
    };
  }
}
