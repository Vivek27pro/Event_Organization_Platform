import { z } from "zod";

/**
 * Validates that a string is a valid ticket code.
 * Rejects invalid patterns before touching the database.
 */
export function isValidTicketCode(code: string | null | undefined): boolean {
  if (!code || typeof code !== "string") {
    return false;
  }
  const trimmed = code.trim();
  if (trimmed.length < 16 || trimmed.length > 64) {
    return false;
  }
  return /^[A-Za-z0-9_-]+$/.test(trimmed);
}

export const CheckInTicketSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  code: z
    .string()
    .trim()
    .refine((val) => isValidTicketCode(val), {
      message: "Ticket code format is invalid",
    }),
});

export type CheckInTicketInput = z.infer<typeof CheckInTicketSchema>;

export const UndoCheckInSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  ticketId: z.string().min(1, "Ticket ID is required"),
});

export type UndoCheckInInput = z.infer<typeof UndoCheckInSchema>;

export const SearchGuestsSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  query: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters")
    .max(80, "Search query cannot exceed 80 characters"),
});

export type SearchGuestsInput = z.infer<typeof SearchGuestsSchema>;

export const CheckInGuestSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  guestId: z.string().min(1, "Guest ID is required"),
});

export type CheckInGuestInput = z.infer<typeof CheckInGuestSchema>;

/**
 * Pure evaluation of whether an event is cancelled, not published,
 * or outside the +/- 24h event day window.
 */
export function checkEventDayStatus(
  event: {
    status: string;
    startsAt?: Date | string | null;
    endsAt?: Date | string | null;
  },
  nowMs: number = Date.now()
): {
  isCancelled: boolean;
  isNotToday: boolean;
  message?: string;
} {
  if (event.status === "CANCELLED") {
    return {
      isCancelled: true,
      isNotToday: false,
      message: "This event has been cancelled. Check-in is blocked.",
    };
  }

  if (event.status !== "PUBLISHED") {
    return {
      isCancelled: false,
      isNotToday: true,
      message: "This event is not published yet. Check-in is only active for published events.",
    };
  }

  if (!event.startsAt) {
    return {
      isCancelled: false,
      isNotToday: true,
      message: "This event does not have scheduled dates configured.",
    };
  }

  const startMs = new Date(event.startsAt).getTime();
  const endMs = event.endsAt ? new Date(event.endsAt).getTime() : startMs + 4 * 60 * 60 * 1000;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  if (nowMs < startMs - ONE_DAY_MS || nowMs > endMs + ONE_DAY_MS) {
    return {
      isCancelled: false,
      isNotToday: true,
      message: "This event is not happening today.",
    };
  }

  return {
    isCancelled: false,
    isNotToday: false,
  };
}
