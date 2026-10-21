import { FORM_TEMPLATES } from "@/features/forms/templates";

/**
 * Normalizes text for robust duplicate comparison:
 * lowercase, stripped of non-alphanumeric chars (except spaces), collapsed whitespace.
 */
export function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Computes simple token overlap (Jaccard similarity) between two strings.
 */
export function calculateTokenSimilarity(strA: string, strB: string): number {
  const normA = normalizeString(strA);
  const normB = normalizeString(strB);

  if (normA === normB) return 1.0;
  if (!normA || !normB) return 0.0;

  const tokensA = new Set(normA.split(" ").filter((t) => t.length > 2));
  const tokensB = new Set(normB.split(" ").filter((t) => t.length > 2));

  if (tokensA.size === 0 || tokensB.size === 0) {
    return normA.includes(normB) || normB.includes(normA) ? 0.8 : 0.0;
  }

  let intersectionCount = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) {
      intersectionCount++;
    }
  }

  const unionSize = tokensA.size + tokensB.size - intersectionCount;
  return unionSize > 0 ? intersectionCount / unionSize : 0.0;
}

/**
 * Checks whether a suggested task title closely matches any existing task title.
 */
export function findTaskDuplicate(
  suggestedTitle: string,
  existingTitles: string[]
): string | null {
  const normCandidate = normalizeString(suggestedTitle);

  for (const existing of existingTitles) {
    const normExisting = normalizeString(existing);
    if (normCandidate === normExisting) {
      return existing;
    }
    // High token similarity threshold (> 0.6)
    if (calculateTokenSimilarity(suggestedTitle, existing) >= 0.6) {
      return existing;
    }
  }

  return null;
}

/**
 * Checks whether a vendor service type already exists in the event.
 */
export function isVendorDuplicate(
  serviceType: string,
  existingServiceTypes: string[]
): boolean {
  return existingServiceTypes.includes(serviceType);
}

/**
 * Checks whether a suggested form template has already been created.
 */
export function isFormTemplateDuplicate(
  templateId: string,
  existingFormTitles: string[]
): boolean {
  const template = FORM_TEMPLATES[templateId];
  if (!template) return false;

  const normTemplateTitle = normalizeString(template.title);
  for (const existing of existingFormTitles) {
    const normExisting = normalizeString(existing);
    if (normExisting === normTemplateTitle) return true;
    if (calculateTokenSimilarity(template.title, existing) >= 0.6) return true;
  }

  return false;
}
