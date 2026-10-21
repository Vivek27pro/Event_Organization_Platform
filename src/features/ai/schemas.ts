import { z } from "zod";
import { stripMarkup } from "./context";

// 1. Task Suggestion
export const aiTaskSuggestionSchema = z.object({
  title: z
    .string()
    .transform((val) => stripMarkup(val).slice(0, 120))
    .refine((val) => val.length > 0, "Title is required"),
  description: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val ? stripMarkup(val).slice(0, 300) : null)),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  daysBeforeEvent: z
    .number()
    .int()
    .min(0)
    .max(365)
    .default(7),
});

export type AITaskSuggestion = z.infer<typeof aiTaskSuggestionSchema>;

// 2. Vendor Suggestion
export const validVendorServiceTypes = [
  "PHOTOGRAPHY",
  "CATERING",
  "DECORATION",
  "VENUE",
  "DJ_MUSIC",
  "SECURITY",
  "TRANSPORT",
  "PRINTING",
  "EQUIPMENT",
  "OTHER",
] as const;

export const aiVendorSuggestionSchema = z.object({
  serviceType: z.enum(validVendorServiceTypes),
  reason: z
    .string()
    .transform((val) => stripMarkup(val).slice(0, 200))
    .default("Recommended for event requirements"),
});

export type AIVendorSuggestion = z.infer<typeof aiVendorSuggestionSchema>;

// 3. Budget Category Suggestion
export const validBudgetCategories = [
  "VENUE",
  "FOOD",
  "DECORATION",
  "ENTERTAINMENT",
  "MARKETING",
  "STAFF",
  "TRANSPORT",
  "OTHER",
] as const;

export const aiBudgetSuggestionSchema = z.object({
  category: z.enum(validBudgetCategories),
  percent: z
    .number()
    .int()
    .min(0)
    .max(100),
});

export type AIBudgetSuggestion = z.infer<typeof aiBudgetSuggestionSchema>;

// 4. Form Template Suggestion
export const validFormTemplateIds = [
  "basic_registration",
  "wedding_guest",
  "conference_registration",
] as const;

export const aiFormSuggestionSchema = z.object({
  templateId: z.enum(validFormTemplateIds),
  reason: z
    .string()
    .transform((val) => stripMarkup(val).slice(0, 200))
    .default("Relevant form template"),
});

export type AIFormSuggestion = z.infer<typeof aiFormSuggestionSchema>;

// 5. Complete Plan Output
export const aiPlanOutputSchema = z.object({
  summary: z
    .string()
    .transform((val) => stripMarkup(val).slice(0, 400))
    .default("Generated event plan proposal."),
  tasks: z.array(aiTaskSuggestionSchema).max(15).default([]),
  vendors: z.array(aiVendorSuggestionSchema).max(10).default([]),
  budget: z.array(aiBudgetSuggestionSchema).max(8).default([]),
  forms: z.array(aiFormSuggestionSchema).max(3).default([]),
});

export type AIPlanOutput = z.infer<typeof aiPlanOutputSchema>;

export interface ParseAIPlanResult {
  success: boolean;
  data?: AIPlanOutput;
  error?: "INVALID_JSON" | "EMPTY_RESPONSE" | "SCHEMA_FAILURE" | string;
}

/**
 * Extracts JSON content from raw LLM output by removing code fences
 * and locating the outermost curly braces.
 */
export function extractJsonString(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;

  let text = raw.trim();

  // Strip markdown code fences if present (e.g. ```json ... ``` or ``` ... ```)
  const fenceRegex = /^```(?:json)?\s*([\s\S]*?)\s*```$/i;
  const match = text.match(fenceRegex);
  if (match) {
    text = match[1].trim();
  }

  // Find the first '{' and the last '}'
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  return text.substring(start, end + 1);
}

/**
 * Pure parser and validator:
 * 1. Strips markup and code fences.
 * 2. Parses JSON safely (no eval or Function).
 * 3. Drops individual invalid items instead of rejecting the entire plan.
 * 4. Normalizes and validates budget totals (sum <= 100).
 * 5. Deduplicates vendor service types, budget categories, and form template IDs.
 */
export function parseAndValidateAIPlanResponse(rawText: string): ParseAIPlanResult {
  const jsonStr = extractJsonString(rawText);
  if (!jsonStr) {
    return { success: false, error: "INVALID_JSON" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return { success: false, error: "INVALID_JSON" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { success: false, error: "SCHEMA_FAILURE" };
  }

  const rawObj = parsed as Record<string, unknown>;

  // Summary
  const summaryRaw = typeof rawObj.summary === "string" ? rawObj.summary : "";
  const summary = stripMarkup(summaryRaw).slice(0, 400) || "AI generated plan proposal.";

  // Filter and sanitize tasks (up to 15)
  const validTasks: AITaskSuggestion[] = [];
  if (Array.isArray(rawObj.tasks)) {
    for (const item of rawObj.tasks) {
      if (validTasks.length >= 15) break;
      const res = aiTaskSuggestionSchema.safeParse(item);
      if (res.success && res.data.title.trim().length > 0) {
        validTasks.push(res.data);
      }
    }
  }

  // Filter and sanitize vendors (up to 10, unique by serviceType)
  const validVendors: AIVendorSuggestion[] = [];
  const seenServiceTypes = new Set<string>();
  if (Array.isArray(rawObj.vendors)) {
    for (const item of rawObj.vendors) {
      if (validVendors.length >= 10) break;
      const res = aiVendorSuggestionSchema.safeParse(item);
      if (res.success && !seenServiceTypes.has(res.data.serviceType)) {
        seenServiceTypes.add(res.data.serviceType);
        validVendors.push(res.data);
      }
    }
  }

  // Filter and sanitize budget (up to 8, unique by category, sum of percent <= 100)
  const validBudget: AIBudgetSuggestion[] = [];
  const seenCategories = new Set<string>();
  let currentTotalPercent = 0;
  if (Array.isArray(rawObj.budget)) {
    for (const item of rawObj.budget) {
      if (validBudget.length >= 8) break;
      const res = aiBudgetSuggestionSchema.safeParse(item);
      if (res.success && !seenCategories.has(res.data.category)) {
        // If adding this percentage would exceed 100%, trim it or skip if remaining is 0
        const remainingAllowed = 100 - currentTotalPercent;
        if (remainingAllowed > 0) {
          const clampedPercent = Math.min(res.data.percent, remainingAllowed);
          if (clampedPercent > 0) {
            seenCategories.add(res.data.category);
            validBudget.push({
              category: res.data.category,
              percent: clampedPercent,
            });
            currentTotalPercent += clampedPercent;
          }
        }
      }
    }
  }

  // Filter and sanitize forms (up to 3, unique by templateId)
  const validForms: AIFormSuggestion[] = [];
  const seenFormTemplates = new Set<string>();
  if (Array.isArray(rawObj.forms)) {
    for (const item of rawObj.forms) {
      if (validForms.length >= 3) break;
      const res = aiFormSuggestionSchema.safeParse(item);
      if (res.success && !seenFormTemplates.has(res.data.templateId)) {
        seenFormTemplates.add(res.data.templateId);
        validForms.push(res.data);
      }
    }
  }

  const finalPlan: AIPlanOutput = {
    summary,
    tasks: validTasks,
    vendors: validVendors,
    budget: validBudget,
    forms: validForms,
  };

  return {
    success: true,
    data: finalPlan,
  };
}
