import { z } from "zod";
import crypto from "crypto";

export const FORM_STATUSES = ["DRAFT", "PUBLISHED", "CLOSED"] as const;
export type FormStatus = (typeof FORM_STATUSES)[number];

export const FORM_FIELD_TYPES = [
  "TEXT",
  "LONG_TEXT",
  "NUMBER",
  "EMAIL",
  "PHONE",
  "DROPDOWN",
  "CHECKBOX",
  "RADIO",
  "DATE",
  "FILE_UPLOAD",
] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const MAX_FORM_FIELDS = 30;
export const MAX_FORM_TITLE_LENGTH = 120;
export const MAX_FIELD_LABEL_LENGTH = 120;
export const MAX_RESPONSES_HARD_CAP = 5000;

export const TEXT_MAX_LENGTH = 200;
export const LONG_TEXT_MAX_LENGTH = 2000;
export const OPTION_MAX_LENGTH = 80;
export const MIN_OPTIONS_COUNT = 2;
export const MAX_OPTIONS_COUNT = 20;

/**
 * Generates a cryptographically secure, URL-safe random string of at least 22 characters.
 */
export function generatePublicId(): string {
  // 18 random bytes in base64url produces exactly 24 URL-safe characters [A-Za-z0-9_-]
  return crypto.randomBytes(18).toString("base64url");
}

/**
 * Validates a phone string:
 * - Allowed characters: digits, spaces, +, -, (, )
 * - Total digit count must be between 7 and 15
 */
export function isValidPhoneNumber(phone: string): boolean {
  if (!phone || typeof phone !== "string") return false;
  // Check allowed characters only
  const allowedCharsRegex = /^[0-9+\-()\s]+$/;
  if (!allowedCharsRegex.test(phone)) return false;

  // Extract digits only
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Validates a single field options array (for DROPDOWN, RADIO, CHECKBOX):
 * - 2 to 20 options
 * - Each up to 80 characters
 * - No empty options
 * - No duplicate options (case-insensitive)
 */
export function validateFieldOptions(options: unknown): { valid: boolean; error?: string; options?: string[] } {
  if (!Array.isArray(options)) {
    return { valid: false, error: "Options must be an array of choices" };
  }

  if (options.length < MIN_OPTIONS_COUNT || options.length > MAX_OPTIONS_COUNT) {
    return { valid: false, error: `Must have between ${MIN_OPTIONS_COUNT} and ${MAX_OPTIONS_COUNT} options` };
  }

  const sanitized: string[] = [];
  const seenLower = new Set<string>();

  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    if (typeof opt !== "string") {
      return { valid: false, error: `Option #${i + 1} must be text` };
    }
    const trimmed = opt.trim();
    if (!trimmed) {
      return { valid: false, error: `Option #${i + 1} cannot be empty` };
    }
    if (trimmed.length > OPTION_MAX_LENGTH) {
      return { valid: false, error: `Option "${trimmed}" exceeds ${OPTION_MAX_LENGTH} characters` };
    }
    const lower = trimmed.toLowerCase();
    if (seenLower.has(lower)) {
      return { valid: false, error: `Duplicate option found: "${trimmed}"` };
    }
    seenLower.add(lower);
    sanitized.push(trimmed);
  }

  return { valid: true, options: sanitized };
}

export interface FormFieldDefinition {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  helpText?: string | null;
  placeholder?: string | null;
  options?: string[] | null;
  sortOrder?: number;
}

export interface FieldSnapshotItem {
  id: string;
  label: string;
  type: FormFieldType;
}

/**
 * Pure function to validate form submission answers against current field definitions.
 * Never trust the browser! Used by both public submit action and unit tests.
 */
export function validateFormSubmission(
  fields: FormFieldDefinition[],
  rawAnswers: Record<string, unknown>
): {
  valid: boolean;
  errors: Record<string, string>;
  sanitizedAnswers: Record<string, unknown>;
} {
  const errors: Record<string, string> = {};
  const sanitizedAnswers: Record<string, unknown> = {};

  const fieldMap = new Map<string, FormFieldDefinition>();
  for (const f of fields) {
    fieldMap.set(f.id, f);
  }

  // 1. Reject unknown field IDs
  for (const fieldId of Object.keys(rawAnswers)) {
    if (!fieldMap.has(fieldId)) {
      errors[fieldId] = "Unknown form field";
    }
  }

  // 2. Validate each expected field
  for (const field of fields) {
    const rawVal = rawAnswers[field.id];

    // Check required
    const isEmpty =
      rawVal === undefined ||
      rawVal === null ||
      (typeof rawVal === "string" && rawVal.trim() === "") ||
      (Array.isArray(rawVal) && rawVal.length === 0);

    if (field.required && isEmpty) {
      errors[field.id] = `${field.label} is required`;
      continue;
    }

    // Optional field with empty value
    if (isEmpty) {
      sanitizedAnswers[field.id] = field.type === "CHECKBOX" ? [] : null;
      continue;
    }

    // Type-specific validations
    switch (field.type) {
      case "TEXT": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Must be a text value";
          break;
        }
        const trimmed = rawVal.trim();
        if (trimmed.length > TEXT_MAX_LENGTH) {
          errors[field.id] = `Cannot exceed ${TEXT_MAX_LENGTH} characters`;
          break;
        }
        sanitizedAnswers[field.id] = trimmed;
        break;
      }

      case "LONG_TEXT": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Must be a text value";
          break;
        }
        const trimmed = rawVal.trim();
        if (trimmed.length > LONG_TEXT_MAX_LENGTH) {
          errors[field.id] = `Cannot exceed ${LONG_TEXT_MAX_LENGTH} characters`;
          break;
        }
        sanitizedAnswers[field.id] = trimmed;
        break;
      }

      case "NUMBER": {
        const num = typeof rawVal === "number" ? rawVal : Number(String(rawVal).trim());
        if (isNaN(num) || !isFinite(num)) {
          errors[field.id] = "Must be a valid number";
          break;
        }
        sanitizedAnswers[field.id] = num;
        break;
      }

      case "EMAIL": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Must be a valid email";
          break;
        }
        const trimmed = rawVal.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmed)) {
          errors[field.id] = "Must be a valid email address";
          break;
        }
        sanitizedAnswers[field.id] = trimmed.toLowerCase();
        break;
      }

      case "PHONE": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Must be a valid phone number";
          break;
        }
        const trimmed = rawVal.trim();
        if (!isValidPhoneNumber(trimmed)) {
          errors[field.id] = "Phone must contain digits, spaces, + - ( ) only (7 to 15 digits)";
          break;
        }
        sanitizedAnswers[field.id] = trimmed;
        break;
      }

      case "DROPDOWN":
      case "RADIO": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Select an option";
          break;
        }
        const val = rawVal.trim();
        const allowedOptions = Array.isArray(field.options) ? field.options : [];
        if (!allowedOptions.includes(val)) {
          errors[field.id] = "Selected value is not a valid option";
          break;
        }
        sanitizedAnswers[field.id] = val;
        break;
      }

      case "CHECKBOX": {
        if (!Array.isArray(rawVal)) {
          errors[field.id] = "Selection must be a list of choices";
          break;
        }
        const allowedOptions = Array.isArray(field.options) ? field.options : [];
        const cleaned: string[] = [];
        let invalidOption = false;

        for (const item of rawVal) {
          if (typeof item !== "string" || !allowedOptions.includes(item.trim())) {
            invalidOption = true;
            break;
          }
          cleaned.push(item.trim());
        }

        if (invalidOption) {
          errors[field.id] = "One or more selected choices are invalid";
          break;
        }

        if (field.required && cleaned.length === 0) {
          errors[field.id] = `Please select at least one option`;
          break;
        }

        sanitizedAnswers[field.id] = cleaned;
        break;
      }

      case "DATE": {
        if (typeof rawVal !== "string") {
          errors[field.id] = "Must be a date string";
          break;
        }
        const trimmed = rawVal.trim();
        const dateObj = new Date(trimmed);
        if (isNaN(dateObj.getTime())) {
          errors[field.id] = "Must be a valid date";
          break;
        }
        sanitizedAnswers[field.id] = trimmed;
        break;
      }

      case "FILE_UPLOAD": {
        // Disabled placeholder
        errors[field.id] = "File upload is not supported in this version";
        break;
      }

      default: {
        errors[field.id] = "Unsupported field type";
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitizedAnswers,
  };
}

// Zod Schemas for API / Action inputs

export const formFieldInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Label is required").max(MAX_FIELD_LABEL_LENGTH, `Label max ${MAX_FIELD_LABEL_LENGTH} chars`),
  type: z.enum(FORM_FIELD_TYPES),
  required: z.boolean().default(false),
  helpText: z.string().trim().max(300, "Help text max 300 chars").nullable().optional(),
  placeholder: z.string().trim().max(200, "Placeholder max 200 chars").nullable().optional(),
  options: z.array(z.string().trim().max(OPTION_MAX_LENGTH, `Option max ${OPTION_MAX_LENGTH} chars`)).nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const formCreateSchema = z.object({
  eventId: z.string().min(1, "Event ID required"),
  title: z.string().trim().min(1, "Title is required").max(MAX_FORM_TITLE_LENGTH, `Title max ${MAX_FORM_TITLE_LENGTH} chars`),
  description: z.string().trim().max(2000, "Description max 2000 chars").nullable().optional(),
  confirmationMessage: z.string().trim().max(1000, "Confirmation message max 1000 chars").nullable().optional(),
  closesAt: z.string().datetime().nullable().optional(),
  maxResponses: z.number().int().min(1, "Max responses must be at least 1").max(MAX_RESPONSES_HARD_CAP, `Max responses cannot exceed ${MAX_RESPONSES_HARD_CAP}`).nullable().optional(),
  templateKey: z.string().optional(),
});

export const formUpdateDetailsSchema = z.object({
  formId: z.string().min(1, "Form ID required"),
  title: z.string().trim().min(1, "Title is required").max(MAX_FORM_TITLE_LENGTH, `Title max ${MAX_FORM_TITLE_LENGTH} chars`),
  description: z.string().trim().max(2000, "Description max 2000 chars").nullable().optional(),
  confirmationMessage: z.string().trim().max(1000, "Confirmation message max 1000 chars").nullable().optional(),
  closesAt: z.string().datetime().nullable().optional(),
  maxResponses: z.number().int().min(1, "Max responses must be at least 1").max(MAX_RESPONSES_HARD_CAP, `Max responses cannot exceed ${MAX_RESPONSES_HARD_CAP}`).nullable().optional(),
});

export const formSaveFieldsSchema = z.object({
  formId: z.string().min(1, "Form ID required"),
  fields: z.array(formFieldInputSchema).max(MAX_FORM_FIELDS, `A form cannot exceed ${MAX_FORM_FIELDS} fields`),
});

export const formStatusUpdateSchema = z.object({
  formId: z.string().min(1, "Form ID required"),
  status: z.enum(FORM_STATUSES),
});

export const publicFormSubmitSchema = z.object({
  publicId: z.string().min(1, "Public form ID required"),
  answers: z.record(z.string(), z.unknown()),
  honeypot: z.string().optional().default(""), // Silent honeypot trap
});
