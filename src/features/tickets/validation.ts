import crypto from "crypto";

export const MAX_TICKET_PRICE_PAISE = 10_000_000; // Rs 1,00,000
export const MAX_TICKETS_PER_ORDER = 10;
export const MAX_TICKETS_PER_EMAIL = 10;
export const MAX_TICKET_QUANTITY_TOTAL = 100_000;

/**
 * Generates a readable, lowercase URL-safe slug from the event name
 * plus a secure random suffix of at least 6 characters.
 * Example: "tech-summit-2026-a9f4c2"
 */
export function generatePublicSlug(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "event";

  const randomSuffix = crypto.randomBytes(4).toString("hex").slice(0, 7); // 7 hex chars
  return `${base}-${randomSuffix}`;
}

/**
 * Generates a unique, URL-safe ticket code of at least 24 characters.
 */
export function generateTicketCode(): string {
  // 18 bytes base64url = 24 characters
  return crypto.randomBytes(18).toString("base64url");
}

/**
 * Hashes an order access token using SHA-256.
 */
export function hashOrderToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Derives or generates an order access token.
 * Uses HMAC with a server secret over the idempotencyKey so that retries
 * with the exact same idempotencyKey deterministically yield the same access token
 * without ever storing the plaintext token in the database.
 */
export function deriveOrderAccessToken(
  idempotencyKey: string,
  secretOverride?: string
): { token: string; hash: string } {
  const secret = secretOverride || process.env.AUTH_SECRET || "order-token-secret-salt-2026";
  const token = crypto
    .createHmac("sha256", secret)
    .update(idempotencyKey)
    .digest("base64url"); // 43 URL-safe characters

  const hash = hashOrderToken(token);
  return { token, hash };
}

/**
 * Computes the total order amount in paise from an array of order items.
 * Pure function. Safe under 32-bit Int limits.
 */
export function calculateOrderTotalPaise(
  items: Array<{ quantity: number; unitPricePaise: number }>
): number {
  if (!items || items.length === 0) return 0;

  let total = 0;
  let totalQuantity = 0;

  for (const item of items) {
    if (item.quantity < 1) {
      throw new Error("Item quantity must be at least 1");
    }
    if (item.unitPricePaise < 0 || item.unitPricePaise > MAX_TICKET_PRICE_PAISE) {
      throw new Error(`Unit price must be between 0 and ₹1,00,000 (${MAX_TICKET_PRICE_PAISE} paise)`);
    }

    totalQuantity += item.quantity;
    total += item.quantity * item.unitPricePaise;
  }

  if (totalQuantity > MAX_TICKETS_PER_ORDER) {
    throw new Error(`Maximum ${MAX_TICKETS_PER_ORDER} tickets allowed per order`);
  }

  return total;
}

/**
 * Computes event occupancy combining guest headcount and ticket sales.
 * Pure function shared across Guests and Ticketing modules.
 */
export function computeEventOccupancy(
  guestHeadcount: number,
  completedTicketsCount: number
): number {
  const safeGuests = Math.max(0, guestHeadcount || 0);
  const safeTickets = Math.max(0, completedTicketsCount || 0);
  return safeGuests + safeTickets;
}

/**
 * Evaluates whether a ticket type sale window is open.
 */
export function isSaleWindowOpen(params: {
  saleStartsAt?: Date | string | null;
  saleEndsAt?: Date | string | null;
  eventStartsAt?: Date | string | null;
  eventEndsAt?: Date | string | null;
  eventStatus?: string;
  now?: Date;
}): { isOpen: boolean; reason?: string } {
  const now = params.now ? new Date(params.now) : new Date();

  // Event must be published and not cancelled
  if (params.eventStatus && params.eventStatus !== "PUBLISHED") {
    return { isOpen: false, reason: "Event is not currently published" };
  }

  // Event end check: sales closed when event has already ended
  const eventCutoff = params.eventEndsAt
    ? new Date(params.eventEndsAt)
    : params.eventStartsAt
    ? new Date(params.eventStartsAt)
    : null;

  if (eventCutoff && now.getTime() > eventCutoff.getTime()) {
    return { isOpen: false, reason: "Sales closed: Event has already ended" };
  }

  // Ticket type sale start check
  if (params.saleStartsAt) {
    const saleStart = new Date(params.saleStartsAt);
    if (now.getTime() < saleStart.getTime()) {
      return {
        isOpen: false,
        reason: `Sales start on ${saleStart.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`,
      };
    }
  }

  // Ticket type sale end check
  if (params.saleEndsAt) {
    const saleEnd = new Date(params.saleEndsAt);
    if (now.getTime() > saleEnd.getTime()) {
      return { isOpen: false, reason: "Sales have ended" };
    }
  }

  return { isOpen: true };
}

/**
 * Formats ticket price in paise to human-readable text.
 */
export function formatTicketPrice(pricePaise: number): string {
  if (!pricePaise || pricePaise === 0) {
    return "Free";
  }
  const rupees = pricePaise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}
