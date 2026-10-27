import { z } from "zod";
import { VendorServiceType, BudgetCategory, EventMode, TaskPriority } from "@prisma/client";
import { SYSTEM_CATEGORY_SLUGS } from "@/features/categories/constants";
import { FORM_TEMPLATES } from "@/features/forms/templates";

const ALLOWED_CATEGORY_SLUGS = SYSTEM_CATEGORY_SLUGS as readonly string[];
const ALLOWED_FORM_TEMPLATE_IDS = Object.keys(FORM_TEMPLATES);

export const TemplateTaskSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(500).optional(),
  priority: z.nativeEnum(TaskPriority),
  daysBeforeEvent: z.number().int().min(0).max(365),
});

export const TemplateBudgetSplitSchema = z.object({
  category: z.nativeEnum(BudgetCategory),
  percentage: z.number().min(1).max(100),
});

export const TemplateScheduleItemSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  startOffsetMinutes: z.number().int().min(0).max(1440),
  durationMinutes: z.number().int().min(5).max(720),
});

export const EventTemplateSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(2).max(100),
    categorySlug: z.string().refine((val) => ALLOWED_CATEGORY_SLUGS.includes(val), {
      message: "categorySlug must exist in system categories",
    }),
    defaultMode: z.nativeEnum(EventMode),
    shortDescription: z.string().min(10).max(300),
    suggestedAbout: z.string().min(20).max(1000),
    suggestedExpectedAttendees: z
      .object({
        min: z.number().int().min(1),
        max: z.number().int().min(1),
      })
      .refine((val) => val.max >= val.min, {
        message: "max attendees must be greater than or equal to min attendees",
      }),
    tasks: z.array(TemplateTaskSchema).min(12).max(25),
    vendorTypes: z.array(z.nativeEnum(VendorServiceType)),
    budgetSplit: z
      .array(TemplateBudgetSplitSchema)
      .refine(
        (items) => {
          const total = items.reduce((sum, item) => sum + item.percentage, 0);
          return total <= 100;
        },
        { message: "Budget split percentages must total 100 or less" }
      ),
    scheduleSkeleton: z.array(TemplateScheduleItemSchema).min(4).max(10),
    formTemplateIds: z
      .array(z.string())
      .refine((ids) => ids.every((id) => ALLOWED_FORM_TEMPLATE_IDS.includes(id)), {
        message: "Form template IDs must exist in system form templates",
      }),
    whatYouGetSummary: z.array(z.string().min(3).max(200)).min(3).max(10),
  })
  .superRefine((data, ctx) => {
    // Online templates must not include venue, parking, catering or decoration items
    if (data.defaultMode === "ONLINE") {
      const forbiddenVendors: VendorServiceType[] = [
        VendorServiceType.VENUE,
        VendorServiceType.CATERING,
        VendorServiceType.DECORATION,
        VendorServiceType.TRANSPORT,
      ];
      for (const vt of data.vendorTypes) {
        if (forbiddenVendors.includes(vt)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Online templates cannot contain in-person vendor type: ${vt}`,
            path: ["vendorTypes"],
          });
        }
      }

      const forbiddenBudgetCategories: BudgetCategory[] = [
        BudgetCategory.VENUE,
        BudgetCategory.FOOD,
        BudgetCategory.DECORATION,
        BudgetCategory.TRANSPORT,
      ];
      for (const b of data.budgetSplit) {
        if (forbiddenBudgetCategories.includes(b.category)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Online templates cannot contain in-person budget category: ${b.category}`,
            path: ["budgetSplit"],
          });
        }
      }

      const forbiddenKeywords = ["venue", "parking", "catering", "decoration", "hall", "buffet"];
      for (let i = 0; i < data.tasks.length; i++) {
        const text = `${data.tasks[i].title} ${data.tasks[i].description || ""}`.toLowerCase();
        for (const kw of forbiddenKeywords) {
          if (text.includes(kw)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Online template task "${data.tasks[i].title}" mentions forbidden physical keyword: ${kw}`,
              path: ["tasks", i],
            });
          }
        }
      }
    }
  });

export type EventTemplate = z.infer<typeof EventTemplateSchema>;
export type TemplateTask = z.infer<typeof TemplateTaskSchema>;
export type TemplateBudgetSplit = z.infer<typeof TemplateBudgetSplitSchema>;
export type TemplateScheduleItem = z.infer<typeof TemplateScheduleItemSchema>;
