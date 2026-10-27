"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendOrderConfirmationEmail, sendTicketLookupEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { dispatchNotification } from "@/features/notifications/service";
import {
  CreateTicketTypeSchema,
  UpdateTicketTypeSchema,
  CreateFreeOrderSchema,
  UpdateContactEmailSchema,
  UpdateTicketHolderNameSchema,
  RequestTicketLookupSchema,
  CreateTicketTypeInput,
  UpdateTicketTypeInput,
  CreateFreeOrderInput,
  UpdateContactEmailInput,
  UpdateTicketHolderNameInput,
  RequestTicketLookupInput,
} from "./schemas";
import {
  generateTicketCode,
  deriveOrderAccessToken,
  hashOrderToken,
  computeEventOccupancy,
  isSaleWindowOpen,
  MAX_TICKETS_PER_ORDER,
  MAX_TICKETS_PER_EMAIL,
} from "./validation";

/**
 * Creates a new Ticket Type for an event.
 */
export async function createTicketTypeAction(input: CreateTicketTypeInput) {
  const sessionUser = await requireUser();
  const parsed = CreateTicketTypeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid ticket data",
    };
  }

  const { event } = await requireEventMember(parsed.data.eventId, sessionUser.id);

  if (!can(sessionUser, "ticket:create", event)) {
    return { success: false, error: "Unauthorized: Insufficient permissions to create ticket types" };
  }

  // Payment type check: Free events only allow 0 price
  if (event.paymentType === "FREE" && parsed.data.pricePaise > 0) {
    return {
      success: false,
      error: "This event is marked as Free. Free events cannot have paid ticket types. Change the event payment type in Event Settings first.",
    };
  }

  const ticketType = await prisma.ticketType.create({
    data: {
      eventId: event.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      pricePaise: parsed.data.pricePaise,
      quantityTotal: parsed.data.quantityTotal,
      maxPerOrder: parsed.data.maxPerOrder,
      saleStartsAt: parsed.data.saleStartsAt ? new Date(parsed.data.saleStartsAt) : null,
      saleEndsAt: parsed.data.saleEndsAt ? new Date(parsed.data.saleEndsAt) : null,
      benefits: parsed.data.benefits || [],
      isActive: parsed.data.isActive,
    },
  });

  revalidatePath(`/dashboard/events/${event.id}/tickets`);
  revalidatePath(`/dashboard/events/${event.id}`);

  return { success: true, ticketType };
}

/**
 * Updates an existing Ticket Type.
 */
export async function updateTicketTypeAction(input: UpdateTicketTypeInput) {
  const sessionUser = await requireUser();
  const parsed = UpdateTicketTypeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid ticket data",
    };
  }

  const { event } = await requireEventMember(parsed.data.eventId, sessionUser.id);

  if (!can(sessionUser, "ticket:update", event)) {
    return { success: false, error: "Unauthorized: Insufficient permissions to update ticket types" };
  }

  if (event.paymentType === "FREE" && parsed.data.pricePaise > 0) {
    return {
      success: false,
      error: "This event is marked as Free. Free events cannot have paid ticket types. Change the event payment type in Event Settings first.",
    };
  }

  const existing = await prisma.ticketType.findUnique({
    where: { id: parsed.data.id },
  });

  if (!existing || existing.eventId !== event.id) {
    return { success: false, error: "Ticket type not found" };
  }

  // Check tickets already sold
  const soldCount = await prisma.ticket.count({
    where: { ticketTypeId: existing.id, status: { not: "CANCELLED" } },
  });

  if (parsed.data.quantityTotal < soldCount) {
    return {
      success: false,
      error: `Total quantity cannot be set below the number of tickets already sold (${soldCount}).`,
    };
  }

  // Audit log price change if price modified
  if (existing.pricePaise !== parsed.data.pricePaise) {
    await logAuditEvent({
      userId: sessionUser.id,
      action: "TICKET_TYPE_PRICE_CHANGED",
      entityType: "TICKET_TYPE",
      entityId: existing.id,
      metadata: {
        oldPricePaise: existing.pricePaise,
        newPricePaise: parsed.data.pricePaise,
      },
    });
  }

  const updated = await prisma.ticketType.update({
    where: { id: existing.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      pricePaise: parsed.data.pricePaise,
      quantityTotal: parsed.data.quantityTotal,
      maxPerOrder: parsed.data.maxPerOrder,
      saleStartsAt: parsed.data.saleStartsAt ? new Date(parsed.data.saleStartsAt) : null,
      saleEndsAt: parsed.data.saleEndsAt ? new Date(parsed.data.saleEndsAt) : null,
      benefits: parsed.data.benefits || [],
      isActive: parsed.data.isActive,
    },
  });

  revalidatePath(`/dashboard/events/${event.id}/tickets`);
  revalidatePath(`/dashboard/events/${event.id}`);

  return { success: true, ticketType: updated };
}

/**
 * Toggles a ticket type's active status.
 */
export async function toggleTicketTypeActiveAction(id: string, eventId: string) {
  const sessionUser = await requireUser();
  const { event } = await requireEventMember(eventId, sessionUser.id);

  if (!can(sessionUser, "ticket:update", event)) {
    return { success: false, error: "Unauthorized" };
  }

  const existing = await prisma.ticketType.findUnique({
    where: { id },
  });

  if (!existing || existing.eventId !== event.id) {
    return { success: false, error: "Ticket type not found" };
  }

  const updated = await prisma.ticketType.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });

  revalidatePath(`/dashboard/events/${event.id}/tickets`);
  return { success: true, ticketType: updated };
}

/**
 * Deletes a ticket type ONLY if no orders exist for it.
 */
export async function deleteTicketTypeAction(id: string, eventId: string) {
  const sessionUser = await requireUser();
  const { event } = await requireEventMember(eventId, sessionUser.id);

  if (!can(sessionUser, "ticket:delete", event)) {
    return { success: false, error: "Unauthorized" };
  }

  const existing = await prisma.ticketType.findUnique({
    where: { id },
  });

  if (!existing || existing.eventId !== event.id) {
    return { success: false, error: "Ticket type not found" };
  }

  const ordersCount = await prisma.orderItem.count({
    where: { ticketTypeId: id },
  });

  if (ordersCount > 0) {
    return {
      success: false,
      error: "Cannot delete ticket type with existing orders. Please deactivate it instead.",
    };
  }

  await prisma.ticketType.delete({
    where: { id },
  });

  await logAuditEvent({
    userId: sessionUser.id,
    action: "TICKET_TYPE_DELETED",
    entityType: "TICKET_TYPE",
    entityId: id,
    metadata: {
      name: existing.name,
    },
  });

  revalidatePath(`/dashboard/events/${event.id}/tickets`);
  revalidatePath(`/dashboard/events/${event.id}`);

  return { success: true };
}

/**
 * Updates the public contact email for an event.
 */
export async function updateEventContactEmailAction(input: UpdateContactEmailInput) {
  const sessionUser = await requireUser();
  const parsed = UpdateContactEmailSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid email" };
  }

  const { event } = await requireEventMember(parsed.data.eventId, sessionUser.id);

  if (!can(sessionUser, "event:update", event)) {
    return { success: false, error: "Unauthorized" };
  }

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { contactEmail: parsed.data.contactEmail || null },
  });

  revalidatePath(`/dashboard/events/${event.id}/settings`);
  revalidatePath(`/dashboard/events/${event.id}`);

  return { success: true, contactEmail: updated.contactEmail };
}

/**
 * Creates a free ticket order for attendees without logging in.
 * Includes concurrency locking, capacity check, per-email caps,
 * idempotency, and confirmation email simulation.
 */
export async function createFreeOrderAction(
  input: CreateFreeOrderInput,
  clientIpOverride?: string
) {
  const parsed = CreateFreeOrderSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid order information",
    };
  }

  // Honeypot anti-spam check
  if (parsed.data.honeypot && parsed.data.honeypot.trim().length > 0) {
    return { success: false, error: "Registration request rejected." };
  }

  // Rate limiting (10 attempts per minute per IP)
  let clientIp = clientIpOverride;
  if (!clientIp) {
    try {
      const headersList = await headers();
      clientIp =
        headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        headersList.get("x-real-ip") ||
        "127.0.0.1";
    } catch {
      clientIp = "127.0.0.1";
    }
  }

  const rateLimit = await checkRateLimit(`checkout:${clientIp}`, 10, 60_000);
  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many checkout attempts. Please wait a minute before trying again.",
    };
  }

  // Idempotency: return existing order if same key was already processed
  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey: parsed.data.idempotencyKey },
  });

  if (existingOrder) {
    const { token } = deriveOrderAccessToken(parsed.data.idempotencyKey);
    return {
      success: true,
      orderId: existingOrder.id,
      rawToken: token,
      redirectUrl: `/orders/${token}`,
    };
  }

  try {
    const totalRequestedTickets = parsed.data.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    if (totalRequestedTickets < 1 || totalRequestedTickets > MAX_TICKETS_PER_ORDER) {
      return {
        success: false,
        error: `Order quantity must be between 1 and ${MAX_TICKETS_PER_ORDER} tickets.`,
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Parameterized SELECT ... FOR UPDATE locking on Event row (Only allowed raw query per DECISIONS.md)
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${parsed.data.eventId} FOR UPDATE`;

      // 2. Fresh read of Event
      const event = await tx.event.findUnique({
        where: { id: parsed.data.eventId },
        select: {
          id: true,
          name: true,
          status: true,
          suspendedAt: true,
          maxCapacity: true,
          startsAt: true,
          endsAt: true,
        },
      });

      if (!event || event.status !== "PUBLISHED" || event.suspendedAt) {
        throw new Error(
          event?.suspendedAt
            ? "This event is currently unavailable. Ticket registrations are paused."
            : "This event is not currently accepting ticket registrations."
        );
      }

      // Check if event has ended
      const eventCutoff = event.endsAt || event.startsAt;
      if (eventCutoff && new Date().getTime() > new Date(eventCutoff).getTime()) {
        throw new Error("Ticket registration is closed because the event has already ended.");
      }

      // 3. Validate ticket types & stock
      const ticketTypeIds = parsed.data.items.map((it) => it.ticketTypeId);
      const ticketTypes = await tx.ticketType.findMany({
        where: { id: { in: ticketTypeIds }, eventId: event.id },
      });

      if (ticketTypes.length !== parsed.data.items.length) {
        throw new Error("One or more selected ticket types are invalid.");
      }

      for (const item of parsed.data.items) {
        const tt = ticketTypes.find((t) => t.id === item.ticketTypeId)!;

        if (!tt.isActive) {
          throw new Error(`Ticket type "${tt.name}" is no longer active.`);
        }

        // Phase 6A: Free tickets only
        if (tt.pricePaise > 0) {
          throw new Error(
            `"${tt.name}" requires online payment. Online payment coming soon (Phase 6B).`
          );
        }

        // Sale window check
        const windowCheck = isSaleWindowOpen({
          saleStartsAt: tt.saleStartsAt,
          saleEndsAt: tt.saleEndsAt,
          eventStartsAt: event.startsAt,
          eventEndsAt: event.endsAt,
          eventStatus: event.status,
        });

        if (!windowCheck.isOpen) {
          throw new Error(`Ticket sales for "${tt.name}" are unavailable: ${windowCheck.reason}`);
        }

        if (item.quantity > tt.maxPerOrder) {
          throw new Error(
            `Maximum ${tt.maxPerOrder} tickets allowed per order for "${tt.name}".`
          );
        }

        // Check stock
        const soldCount = await tx.ticket.count({
          where: { ticketTypeId: tt.id, status: { not: "CANCELLED" } },
        });

        if (soldCount + item.quantity > tt.quantityTotal) {
          const remaining = Math.max(0, tt.quantityTotal - soldCount);
          throw new Error(
            remaining === 0
              ? `"${tt.name}" is sold out.`
              : `Only ${remaining} ticket${remaining > 1 ? "s" : ""} remaining for "${tt.name}".`
          );
        }
      }

      // 4. Capacity enforcement (combining guest headcount + completed tickets)
      if (event.maxCapacity) {
        const confirmedGuests = await tx.guest.findMany({
          where: {
            eventId: event.id,
            status: { in: ["CONFIRMED", "REGISTERED", "ATTENDED"] },
          },
          select: { partySize: true },
        });
        const guestHeadcount = confirmedGuests.reduce(
          (sum, g) => sum + (g.partySize || 1),
          0
        );

        const completedTickets = await tx.ticket.count({
          where: { eventId: event.id, status: { not: "CANCELLED" } },
        });

        const currentOccupancy = computeEventOccupancy(guestHeadcount, completedTickets);
        if (currentOccupancy + totalRequestedTickets > event.maxCapacity) {
          throw new Error("Event has reached maximum attendee capacity.");
        }
      }

      // 5. Per-email cap: at most 10 tickets in total per email per event
      const existingEmailTickets = await tx.ticket.count({
        where: {
          eventId: event.id,
          order: { buyerEmail: parsed.data.buyerEmail },
          status: { not: "CANCELLED" },
        },
      });

      if (existingEmailTickets + totalRequestedTickets > MAX_TICKETS_PER_EMAIL) {
        const remainingAllowed = Math.max(0, MAX_TICKETS_PER_EMAIL - existingEmailTickets);
        throw new Error(
          `Maximum ${MAX_TICKETS_PER_EMAIL} tickets per email allowed for this event. You have already claimed ${existingEmailTickets} ticket${existingEmailTickets === 1 ? "" : "s"} (${remainingAllowed} remaining allowed).`
        );
      }

      // 6. Generate order and tickets
      const { token, hash } = deriveOrderAccessToken(parsed.data.idempotencyKey);

      const order = await tx.order.create({
        data: {
          eventId: event.id,
          buyerName: parsed.data.buyerName,
          buyerEmail: parsed.data.buyerEmail,
          buyerPhone: parsed.data.buyerPhone || null,
          status: "COMPLETED",
          totalPaise: 0,
          idempotencyKey: parsed.data.idempotencyKey,
          accessTokenHash: hash,
        },
      });

      const createdTickets: Array<{ code: string; typeName: string; holderName: string }> = [];

      for (const item of parsed.data.items) {
        const tt = ticketTypes.find((t) => t.id === item.ticketTypeId)!;
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            ticketTypeId: item.ticketTypeId,
            quantity: item.quantity,
            unitPricePaise: 0,
          },
        });

        for (let i = 0; i < item.quantity; i++) {
          const code = generateTicketCode();
          await tx.ticket.create({
            data: {
              orderId: order.id,
              eventId: event.id,
              ticketTypeId: item.ticketTypeId,
              holderName: parsed.data.buyerName,
              code,
              status: "VALID",
            },
          });
          createdTickets.push({
            code,
            typeName: tt.name,
            holderName: parsed.data.buyerName,
          });
        }
      }

      return {
        order,
        token,
        eventName: event.name,
        createdTickets,
      };
    });

    // Send confirmation email (console simulation only; never logs PII to DB audit logs)
    await sendOrderConfirmationEmail({
      buyerEmail: parsed.data.buyerEmail,
      buyerName: parsed.data.buyerName,
      eventName: result.eventName,
      rawToken: result.token,
      ticketCount: totalRequestedTickets,
      ticketLinks: result.createdTickets,
    });

    // Dispatch TICKET_ORDER_COMPLETED notification
    void dispatchNotification("TICKET_ORDER_COMPLETED", {
      eventId: parsed.data.eventId,
      eventName: result.eventName,
      ticketCount: totalRequestedTickets,
    });

    // Check if event capacity reached 90%
    void (async () => {
      try {
        const ev = await prisma.event.findUnique({
          where: { id: parsed.data.eventId },
          select: { maxCapacity: true, name: true },
        });
        if (ev?.maxCapacity) {
          const [confirmedGuests, ticketCount] = await Promise.all([
            prisma.guest.findMany({
              where: {
                eventId: parsed.data.eventId,
                status: { in: ["CONFIRMED", "REGISTERED", "ATTENDED"] },
              },
              select: { partySize: true },
            }),
            prisma.ticket.count({
              where: { eventId: parsed.data.eventId, status: { not: "CANCELLED" } },
            }),
          ]);
          const totalHeadcount =
            confirmedGuests.reduce((sum, g) => sum + (g.partySize || 1), 0) + ticketCount;
          const percentage = Math.round((totalHeadcount / ev.maxCapacity) * 100);
          if (percentage >= 90) {
            await dispatchNotification("CAPACITY_NEARLY_FULL", {
              eventId: parsed.data.eventId,
              eventName: ev.name,
              percentage,
              dedupeKey: `capacity-90:${parsed.data.eventId}`,
            });
          }
        }
      } catch (err) {
        logger.warn("[tickets/order] Capacity check non-fatal error", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();

    return {
      success: true,
      orderId: result.order.id,
      rawToken: result.token,
      redirectUrl: `/orders/${result.token}`,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to complete ticket order";
    return { success: false, error: message };
  }
}

/**
 * Updates attendee ticket holder name.
 * Allowed strictly for VALID tickets before the event starts.
 * Validated with Zod, rate-limited per IP, and writes nothing personal to AuditLog.
 */
export async function updateTicketHolderNameAction(input: UpdateTicketHolderNameInput) {
  const parsed = UpdateTicketHolderNameSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid holder name input",
    };
  }

  let clientIp = "127.0.0.1";
  try {
    const reqHeaders = await headers();
    clientIp = getClientIp(reqHeaders);
  } catch {
    clientIp = "127.0.0.1";
  }

  const rateLimit = await checkRateLimit(`edit-holder:${clientIp}`, 15, 60_000);

  if (!rateLimit.success) {
    return {
      success: false,
      error: "Too many update requests. Please wait a minute before trying again.",
    };
  }

  const tokenHash = hashOrderToken(parsed.data.orderToken.trim());
  const order = await prisma.order.findUnique({
    where: { accessTokenHash: tokenHash },
    include: {
      event: {
        select: {
          id: true,
          startsAt: true,
          status: true,
        },
      },
      tickets: true,
    },
  });

  if (!order) {
    return {
      success: false,
      error: "Order not found or invalid access token.",
    };
  }

  // Holder name can only be edited before event start time
  if (order.event.startsAt && new Date(order.event.startsAt).getTime() <= Date.now()) {
    return {
      success: false,
      error: "Cannot change ticket holder: the event has already started.",
    };
  }

  const ticket = order.tickets.find((t) => t.id === parsed.data.ticketId);
  if (!ticket) {
    return {
      success: false,
      error: "Ticket not found in this order.",
    };
  }

  if (ticket.status !== "VALID") {
    return {
      success: false,
      error: `Cannot change holder name for a ${ticket.status.toLowerCase()} ticket.`,
    };
  }

  const newHolderName = parsed.data.holderName.trim();

  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { holderName: newHolderName },
  });

  // Strict privacy rule: write NOTHING personal (no names/emails) to AuditLog
  await logAuditEvent({
    userId: null,
    action: "TICKET_HOLDER_UPDATED",
    entityType: "TICKET",
    entityId: ticket.id,
    metadata: {
      eventId: order.eventId,
      previousLength: ticket.holderName.length,
      newLength: newHolderName.length,
    },
  });

  try {
    revalidatePath(`/orders/${parsed.data.orderToken}`);
    revalidatePath(`/t/${ticket.code}`);
  } catch {
    // Ignored in test environments
  }

  return {
    success: true,
    message: "Ticket holder name updated successfully.",
    updatedHolderName: newHolderName,
  };
}

/**
 * Public "Find my tickets" request flow.
 * ALWAYS answers with the exact same generic message to prevent account enumeration.
 * Strictly rate limited per IP and per email.
 * If orders exist, creates a high-entropy 30-minute lookup token (storing only SHA-256 hash).
 */
export async function requestTicketLookupAction(
  input: RequestTicketLookupInput
): Promise<{ success: boolean; message?: string; error?: string }> {
  const GENERIC_RESPONSE = {
    success: true,
    message: "If we found tickets for this email, we sent a link to view them.",
  };

  const parsed = RequestTicketLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Please provide a valid email address.",
    };
  }

  // Silent honeypot anti-abuse check
  if (parsed.data.honeypot && parsed.data.honeypot.trim().length > 0) {
    return GENERIC_RESPONSE;
  }

  let clientIp = "127.0.0.1";
  try {
    const reqHeaders = await headers();
    clientIp = getClientIp(reqHeaders);
  } catch {
    clientIp = "127.0.0.1";
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  // Strict rate limiting: 5 requests per 10 minutes per IP and per email
  const ipLimit = await checkRateLimit(`lookup-ip:${clientIp}`, 5, 600_000);
  const emailLimit = await checkRateLimit(`lookup-email:${normalizedEmail}`, 5, 600_000);

  if (!ipLimit.success || !emailLimit.success) {
    return {
      success: false,
      error: "Too many lookup attempts. Please wait a few minutes before trying again.",
    };
  }

  // Check if orders exist under this email (case-insensitive)
  const orders = await prisma.order.findMany({
    where: {
      buyerEmail: { equals: normalizedEmail, mode: "insensitive" },
    },
    select: {
      id: true,
      _count: {
        select: { tickets: true },
      },
    },
  });

  if (orders.length > 0) {
    // Generate secure 32+ URL-safe token (24 bytes base64url = 32 chars)
    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await prisma.ticketLookupToken.create({
      data: {
        emailNormalized: normalizedEmail,
        tokenHash,
        expiresAt,
      },
    });

    const totalTickets = orders.reduce((sum, o) => sum + o._count.tickets, 0);

    // Send email (console simulation only; never logs PII to DB audit logs)
    await sendTicketLookupEmail({
      email: parsed.data.email.trim(),
      rawToken,
      ticketCount: totalTickets,
    });
  }

  return GENERIC_RESPONSE;
}

/**
 * Utility function to prune expired ticket lookup tokens.
 */
export async function cleanupExpiredTicketLookupTokens(): Promise<{ deletedCount: number }> {
  const result = await prisma.ticketLookupToken.deleteMany({
    where: {
      expiresAt: { lt: new Date() },
    },
  });
  return { deletedCount: result.count };
}
