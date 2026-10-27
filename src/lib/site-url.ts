/**
 * Helper to obtain and validate the canonical base URL for the site.
 * Defaults to http://localhost:3000 if NEXT_PUBLIC_SITE_URL is unset or malformed.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return "http://localhost:3000";

  try {
    const parsed = new URL(raw);
    // Remove trailing slashes
    return parsed.origin;
  } catch {
    return "http://localhost:3000";
  }
}
