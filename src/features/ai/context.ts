import crypto from "crypto";
import { EventMode } from "@prisma/client";

export interface RawEventContextSource {
  name: string;
  categoryName?: string | null;
  mode: EventMode;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  expectedAttendees?: number | null;
  maxCapacity?: number | null;
  totalBudgetPaise?: number | null;
  requirementsText?: string | null;
  description?: string | null;
  existingTasks?: Array<{ title: string }>;
  existingVendors?: Array<{ serviceType: string }>;
  existingForms?: Array<{ title: string }>;
}

export interface SanitizedAIContext {
  eventName: string;
  category: string;
  mode: string;
  startDate: string | null;
  endDate: string | null;
  expectedAttendees: number | null;
  maxCapacity: number | null;
  totalBudgetRupees: number | null;
  description: string;
  existingTaskTitles: string[];
  existingVendorTypes: string[];
  existingFormTitles: string[];
}

export interface BuildAIContextResult {
  context: SanitizedAIContext;
  promptDataString: string;
  inputHash: string;
}

/**
 * Redacts email addresses and phone numbers from user-entered text
 * so PII cannot enter the prompt sent to external AI providers.
 */
export function redactPII(text: string): string {
  // Redact emails (standard email pattern)
  const noEmails = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi,
    "[EMAIL_REDACTED]"
  );

  // Redact phone numbers (international & local patterns like +91 98765 43210, 9876543210, (123) 456-7890)
  const noPhones = noEmails.replace(
    /(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g,
    (match) => {
      // Avoid matching small numbers like "2026" or "100" by requiring >= 7 digits total
      const digitCount = (match.match(/\d/g) || []).length;
      return digitCount >= 7 ? "[PHONE_REDACTED]" : match;
    }
  );

  return noPhones;
}

/**
 * Strips HTML and script-like tags from untrusted text.
 */
export function stripMarkup(text: string): string {
  return text.replace(/<[^>]*>/g, "").trim();
}

/**
 * Pure function: extracts strictly non-personal facts for the AI prompt.
 * Enforces allowlist, redacts PII, truncates text to 4000 characters,
 * and derives a deterministic SHA-256 inputHash.
 */
export function buildAIPlanContext(source: RawEventContextSource): BuildAIContextResult {
  // Combine description and requirements text
  const combinedRaw = [source.description || "", source.requirementsText || ""]
    .filter(Boolean)
    .join("\n\n");

  const sanitizedClean = stripMarkup(combinedRaw);
  const redacted = redactPII(sanitizedClean);
  // Max 4000 characters allowed
  const truncatedDescription = redacted.slice(0, 4000).trim();

  // Clean existing names/types to avoid duplicate suggestions (names ONLY, no IDs or details)
  const existingTaskTitles = (source.existingTasks || [])
    .map((t) => stripMarkup(t.title).slice(0, 100))
    .filter(Boolean)
    .slice(0, 50);

  const existingVendorTypes = Array.from(
    new Set((source.existingVendors || []).map((v) => v.serviceType))
  );

  const existingFormTitles = (source.existingForms || [])
    .map((f) => stripMarkup(f.title).slice(0, 100))
    .filter(Boolean)
    .slice(0, 20);

  const startDateStr = source.startsAt
    ? new Date(source.startsAt).toISOString().split("T")[0]
    : null;
  const endDateStr = source.endsAt
    ? new Date(source.endsAt).toISOString().split("T")[0]
    : null;

  const totalBudgetRupees =
    typeof source.totalBudgetPaise === "number" && source.totalBudgetPaise > 0
      ? Math.round(source.totalBudgetPaise / 100)
      : null;

  const context: SanitizedAIContext = {
    eventName: stripMarkup(source.name).slice(0, 120),
    category: stripMarkup(source.categoryName || "General").slice(0, 60),
    mode: source.mode,
    startDate: startDateStr,
    endDate: endDateStr,
    expectedAttendees: source.expectedAttendees || null,
    maxCapacity: source.maxCapacity || null,
    totalBudgetRupees,
    description: truncatedDescription,
    existingTaskTitles,
    existingVendorTypes,
    existingFormTitles,
  };

  const promptDataString = JSON.stringify(context, Object.keys(context).sort(), 2);
  const inputHash = crypto.createHash("sha256").update(promptDataString, "utf-8").digest("hex");

  return {
    context,
    promptDataString,
    inputHash,
  };
}
