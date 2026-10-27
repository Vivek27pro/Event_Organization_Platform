import { z } from "zod";

export const EventModeEnum = z.enum(["IN_PERSON", "ONLINE", "HYBRID"]);
export const EventVisibilityEnum = z.enum(["PUBLIC", "PRIVATE", "INVITE_ONLY"]);
export const PaymentTypeEnum = z.enum(["FREE", "PAID"]);
export const EventStatusEnum = z.enum(["DRAFT", "PUBLISHED", "COMPLETED", "CANCELLED"]);
export const ThemeModeEnum = z.enum(["LIGHT", "DARK", "SYSTEM"]);

export const UpdateEventCustomizationSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Accent color must be in #RRGGBB format")
    .nullable()
    .optional()
    .or(z.literal("")),
  themeMode: ThemeModeEnum.default("SYSTEM"),
  tagline: z
    .string()
    .trim()
    .max(120, "Tagline must be 120 characters or less")
    .nullable()
    .optional()
    .or(z.literal("")),
  bannerUrl: z
    .string()
    .trim()
    .url("Banner URL must be a valid URL")
    .refine((url) => !url || url.startsWith("https://"), {
      message: "Banner URL must use secure https:// protocol",
    })
    .nullable()
    .optional()
    .or(z.literal("")),
});

export type UpdateEventCustomizationInput = z.infer<typeof UpdateEventCustomizationSchema>;

export const customCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: "Category name must be at least 2 characters." })
    .max(40, { message: "Category name must not exceed 40 characters." }),
});

/**
 * Event Form Schema covering all wizard steps.
 */
export const eventFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, { message: "Event name is required." }),
  categoryId: z.string().optional(),
  newCategoryName: z
    .string()
    .trim()
    .min(2, { message: "Custom category must be 2-40 characters." })
    .max(40, { message: "Custom category must be 2-40 characters." })
    .optional()
    .or(z.literal("")),
  description: z.string().optional(),
  bannerUrl: z.string().url({ message: "Banner URL must be a valid URL." }).optional().or(z.literal("")),

  // Step 2: Date & Location
  mode: EventModeEnum.default("IN_PERSON"),
  startDate: z.string().optional(),
  startTime: z.string().optional(),
  endDate: z.string().optional(),
  endTime: z.string().optional(),
  venueName: z.string().optional(),
  address: z.string().optional(),
  meetingUrl: z.string().url({ message: "Meeting link must be a valid URL." }).optional().or(z.literal("")),

  // Step 3: Audience
  expectedAttendees: z.coerce.number().int().nonnegative().optional(),
  maxCapacity: z.coerce.number().int().nonnegative().optional(),
  ageGroup: z.string().optional(),
  visibility: EventVisibilityEnum.default("PUBLIC"),

  // Step 4: Requirements
  requirementsText: z.string().optional(),

  // Step 5: Budget (in Rupees, converted to paise on save)
  totalBudgetRupees: z.coerce.number().nonnegative().optional(),

  // Step 6: Payment
  paymentType: PaymentTypeEnum.default("FREE"),

  // Template origin (Phase 9B)
  templateSlug: z.string().optional(),
});

export type EventFormInput = z.infer<typeof eventFormSchema>;

/**
 * Validates requirements specifically needed for PUBLISHING an event.
 * Publishing requires: name, category, start date/time, and a venue or meeting link.
 */
export function validateEventForPublishing(data: Partial<EventFormInput>): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.name || data.name.trim().length === 0) {
    errors.push("Event name is required to publish.");
  }

  if (!data.categoryId && !data.newCategoryName) {
    errors.push("An event category is required to publish.");
  }

  if (!data.startDate || !data.startTime) {
    errors.push("Start date and time are required to publish.");
  }

  if (data.mode === "IN_PERSON" && !data.venueName && !data.address) {
    errors.push("Venue name or address is required for in-person events.");
  }

  if (data.mode === "ONLINE" && !data.meetingUrl) {
    errors.push("A meeting link is required for online events.");
  }

  if (data.mode === "HYBRID" && (!data.venueName && !data.address) && !data.meetingUrl) {
    errors.push("Hybrid events require both a venue/address and a meeting link.");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
