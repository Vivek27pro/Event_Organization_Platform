import { EventTemplate, EventTemplateSchema } from "./schema";
import { weddingTemplate } from "./data/wedding";
import { birthdayTemplate } from "./data/birthday";
import { corporateEventTemplate } from "./data/corporate-event";
import { conferenceTemplate } from "./data/conference";
import { collegeFestTemplate } from "./data/college-fest";
import { concertTemplate } from "./data/concert";
import { onlineWebinarTemplate } from "./data/online-webinar";

/**
 * Raw list of registered templates.
 */
const TEMPLATES_LIST: EventTemplate[] = [
  weddingTemplate,
  birthdayTemplate,
  corporateEventTemplate,
  conferenceTemplate,
  collegeFestTemplate,
  concertTemplate,
  onlineWebinarTemplate,
];

/**
 * Validates each template against its Zod schema upon load.
 */
export const TEMPLATE_REGISTRY: Record<string, EventTemplate> = {};

for (const tmpl of TEMPLATES_LIST) {
  const parsed = EventTemplateSchema.parse(tmpl);
  TEMPLATE_REGISTRY[parsed.slug] = parsed;
}

export const TEMPLATE_SLUGS: string[] = Object.keys(TEMPLATE_REGISTRY);

/**
 * Get all available event templates.
 */
export function getAllTemplates(): EventTemplate[] {
  return Object.values(TEMPLATE_REGISTRY);
}

/**
 * Find a template by slug from the allowlist registry.
 * Returns null if not found.
 */
export function getTemplateBySlug(slug: string | null | undefined): EventTemplate | null {
  if (!slug || typeof slug !== "string") return null;
  const cleanSlug = slug.trim().toLowerCase();
  return TEMPLATE_REGISTRY[cleanSlug] || null;
}

/**
 * Pure prefill helper for the event wizard.
 * Returns ONLY: categorySlug, mode, description (about), and expectedAttendees.
 * Returns null if template is unknown or invalid.
 */
export interface TemplateWizardPrefill {
  categorySlug: string;
  mode: string;
  about: string;
  expectedAttendees: number;
  templateName: string;
  templateSlug: string;
}

export function extractTemplateWizardPrefill(
  slug: string | null | undefined
): TemplateWizardPrefill | null {
  const tmpl = getTemplateBySlug(slug);
  if (!tmpl) return null;

  return {
    categorySlug: tmpl.categorySlug,
    mode: tmpl.defaultMode,
    about: tmpl.suggestedAbout,
    expectedAttendees: Math.round((tmpl.suggestedExpectedAttendees.min + tmpl.suggestedExpectedAttendees.max) / 2),
    templateName: tmpl.name,
    templateSlug: tmpl.slug,
  };
}
