import { z } from "zod";
import Papa from "papaparse";

export const guestStatusEnum = z.enum([
  "INVITED",
  "REGISTERED",
  "CONFIRMED",
  "DECLINED",
  "ATTENDED",
  "NO_SHOW",
]);

export type GuestStatusType = z.infer<typeof guestStatusEnum>;
export type GuestStatus = GuestStatusType;

/**
 * Zod schema for adding a single guest manually.
 */
export const guestCreateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  name: z.string().trim().min(1, "Name is required").max(100, "Name cannot exceed 100 characters"),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number cannot exceed 30 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  partySize: z.coerce.number().int().min(1, "Party size must be at least 1").max(20, "Party size cannot exceed 20").default(1),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes cannot exceed 1000 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  status: guestStatusEnum.default("INVITED"),
});

export type GuestCreateInput = z.infer<typeof guestCreateSchema>;

/**
 * Zod schema for updating an existing guest.
 */
export const guestUpdateSchema = z.object({
  id: z.string().min(1, "Guest ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  name: z.string().trim().min(1, "Name is required").max(100, "Name cannot exceed 100 characters"),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number cannot exceed 30 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  partySize: z.coerce.number().int().min(1, "Party size must be at least 1").max(20, "Party size cannot exceed 20").default(1),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes cannot exceed 1000 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  status: guestStatusEnum,
});

export type GuestUpdateInput = z.infer<typeof guestUpdateSchema>;

/**
 * Schema for quick attendance toggle (ATTENDED or NO_SHOW).
 */
export const guestAttendanceSchema = z.object({
  id: z.string().min(1, "Guest ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  status: z.enum(["ATTENDED", "NO_SHOW"]),
});

export type GuestAttendanceInput = z.infer<typeof guestAttendanceSchema>;

/**
 * Schema for personal RSVP confirmation/decline.
 */
export const rsvpPersonalSchema = z.object({
  token: z.string().min(10, "Valid token is required"),
  status: z.enum(["CONFIRMED", "DECLINED"]),
  partySize: z.coerce.number().int().min(1, "Party size must be at least 1").max(20, "Party size cannot exceed 20").default(1),
  notes: z.string().trim().max(1000).optional().nullable().or(z.literal("").transform(() => null)),
});

export type RsvpPersonalInput = z.infer<typeof rsvpPersonalSchema>;

/**
 * Schema for public general event join (/join/[token]).
 */
export const rsvpJoinSchema = z.object({
  token: z.string().min(10, "Valid join token is required"),
  name: z.string().trim().min(1, "Name is required").max(100, "Name cannot exceed 100 characters"),
  email: z.string().trim().email("Valid email address is required"),
  phone: z.string().trim().max(30).optional().nullable().or(z.literal("").transform(() => null)),
  partySize: z.coerce.number().int().min(1, "Party size must be at least 1").max(20, "Party size cannot exceed 20").default(1),
  notes: z.string().trim().max(1000).optional().nullable().or(z.literal("").transform(() => null)),
});

export type RsvpJoinInput = z.infer<typeof rsvpJoinSchema>;

/**
 * Sanitizes CSV cell content against formula injection.
 * Formula triggers: =, +, -, @
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value).trim();
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export interface ParsedGuestRow {
  rowNumber: number;
  name: string;
  email: string | null;
  phone: string | null;
  partySize: number;
  notes: string | null;
}

export interface InvalidGuestRow {
  rowNumber: number;
  reason: string;
  name?: string;
  email?: string;
}

export interface CsvParseResult {
  validRows: ParsedGuestRow[];
  invalidRows: InvalidGuestRow[];
  duplicatesInFile: number;
  totalParsed: number;
}

/**
 * Pure function to parse, sanitize, and validate CSV string data.
 * Enforces 1MB limit check (caller), 1000 row max, headers: name, email, phone, party_size, notes.
 */
export function parseAndValidateCsv(csvContent: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(csvContent, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim().toLowerCase().replace(/[\s_-]+/g, "_"),
  });

  const validRows: ParsedGuestRow[] = [];
  const invalidRows: InvalidGuestRow[] = [];
  const seenEmails = new Set<string>();
  let duplicatesInFile = 0;

  const rows = parsed.data;
  if (rows.length > 1000) {
    throw new Error("CSV exceeds maximum limit of 1000 rows.");
  }

  rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // Row 1 is header
    const rawName = rawRow.name || rawRow.guest_name || rawRow.full_name || "";
    const rawEmail = rawRow.email || rawRow.email_address || "";
    const rawPhone = rawRow.phone || rawRow.phone_number || rawRow.mobile || "";
    const rawPartySize = rawRow.party_size || rawRow.partysize || rawRow.size || rawRow.guests || "1";
    const rawNotes = rawRow.notes || rawRow.note || rawRow.comments || "";

    const name = sanitizeCsvCell(rawName);
    const email = rawEmail.trim() ? sanitizeCsvCell(rawEmail.trim().toLowerCase()) : null;
    const phone = rawPhone.trim() ? sanitizeCsvCell(rawPhone.trim()) : null;
    const notes = rawNotes.trim() ? sanitizeCsvCell(rawNotes.trim()) : null;

    if (!name || name.trim().length === 0) {
      invalidRows.push({
        rowNumber,
        reason: "Name is required",
        name: rawName,
        email: rawEmail,
      });
      return;
    }

    if (name.length > 100) {
      invalidRows.push({
        rowNumber,
        reason: "Name exceeds 100 characters",
        name: rawName,
        email: rawEmail,
      });
      return;
    }

    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.replace(/^'/, ""))) {
        invalidRows.push({
          rowNumber,
          reason: "Invalid email format",
          name,
          email,
        });
        return;
      }

      const normalizedCleanEmail = email.toLowerCase().replace(/^'/, "");
      if (seenEmails.has(normalizedCleanEmail)) {
        duplicatesInFile++;
        invalidRows.push({
          rowNumber,
          reason: `Duplicate email '${normalizedCleanEmail}' in CSV file`,
          name,
          email,
        });
        return;
      }
      seenEmails.add(normalizedCleanEmail);
    }

    let partySize = 1;
    if (rawPartySize) {
      const parsedSize = parseInt(String(rawPartySize).trim(), 10);
      if (isNaN(parsedSize) || parsedSize < 1 || parsedSize > 20) {
        invalidRows.push({
          rowNumber,
          reason: "Party size must be an integer between 1 and 20",
          name,
          email: email || undefined,
        });
        return;
      }
      partySize = parsedSize;
    }

    validRows.push({
      rowNumber,
      name,
      email: email ? email.replace(/^'/, "") : null,
      phone,
      partySize,
      notes,
    });
  });

  return {
    validRows,
    invalidRows,
    duplicatesInFile,
    totalParsed: rows.length,
  };
}

export interface GuestStatsInput {
  status: GuestStatus | string;
  partySize: number;
}

export interface GuestStatsSummary {
  totalGuests: number;
  totalHeadcount: number;
  activeHeadcount: number; // CONFIRMED + REGISTERED + ATTENDED
  confirmedHeadcount: number;
  registeredHeadcount: number;
  attendedHeadcount: number;
  declinedCount: number;
  invitedCount: number;
  noShowCount: number;
  byStatus: Record<GuestStatus, { count: number; headcount: number }>;
}

/**
 * Pure function to calculate guest counts and headcounts by status.
 */
export function calculateGuestStats(guests: GuestStatsInput[]): GuestStatsSummary {
  const statusRecords: Record<GuestStatus, { count: number; headcount: number }> = {
    INVITED: { count: 0, headcount: 0 },
    REGISTERED: { count: 0, headcount: 0 },
    CONFIRMED: { count: 0, headcount: 0 },
    DECLINED: { count: 0, headcount: 0 },
    ATTENDED: { count: 0, headcount: 0 },
    NO_SHOW: { count: 0, headcount: 0 },
  };

  let totalHeadcount = 0;
  let activeHeadcount = 0;

  for (const g of guests) {
    const status = g.status as GuestStatus;
    const size = Math.max(1, g.partySize || 1);

    totalHeadcount += size;

    if (status in statusRecords) {
      statusRecords[status].count += 1;
      statusRecords[status].headcount += size;
    }

    if (status === "CONFIRMED" || status === "REGISTERED" || status === "ATTENDED") {
      activeHeadcount += size;
    }
  }

  return {
    totalGuests: guests.length,
    totalHeadcount,
    activeHeadcount,
    confirmedHeadcount: statusRecords.CONFIRMED.headcount,
    registeredHeadcount: statusRecords.REGISTERED.headcount,
    attendedHeadcount: statusRecords.ATTENDED.headcount,
    declinedCount: statusRecords.DECLINED.count,
    invitedCount: statusRecords.INVITED.count,
    noShowCount: statusRecords.NO_SHOW.count,
    byStatus: statusRecords,
  };
}

/**
 * Pure capacity validation helper.
 */
export function checkCapacityAvailable(
  currentHeadcount: number,
  partySizeToAdd: number,
  maxCapacity?: number | null
): { allowed: boolean; remainingCapacity: number | null } {
  if (!maxCapacity || maxCapacity <= 0) {
    return { allowed: true, remainingCapacity: null };
  }

  const projected = currentHeadcount + partySizeToAdd;
  const remaining = Math.max(0, maxCapacity - currentHeadcount);

  if (projected > maxCapacity) {
    return { allowed: false, remainingCapacity: remaining };
  }

  return { allowed: true, remainingCapacity: remaining - partySizeToAdd };
}
