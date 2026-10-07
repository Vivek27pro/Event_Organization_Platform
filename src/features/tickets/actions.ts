"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendOrderConfirmationEmail } from "@/lib/email";
import {
  CreateTicketTypeSchema,
  UpdateTicketTypeSchema,
  CreateFreeOrderSchema,
  UpdateContactEmailSchema,
  CreateTicketTypeInput,
  UpdateTicketTypeInput,
  CreateFreeOrderInput,
  UpdateContactEmailInput,
} from "./schemas";
import {
  generateTicketCode,
  deriveOrderAccessToken,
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

  const rateLimit = checkRateLimit(`checkout:${clientIp}`, 10, 60_000);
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
          maxCapacity: true,
          startsAt: true,
          endsAt: true,
        },
      });

      if (!event || event.status !== "PUBLISHED") {
        throw new Error("This event is not currently accepting ticket registrations.");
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

      for (const item of parsed.data.items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            ticketTypeId: item.ticketTypeId,
            quantity: item.quantity,
            unitPricePaise: 0,
          },
        });

        for (let i = 0; i < item.quantity; i++) {
          await tx.ticket.create({
            data: {
              orderId: order.id,
              eventId: event.id,
              ticketTypeId: item.ticketTypeId,
              holderName: parsed.data.buyerName,
              code: generateTicketCode(),
              status: "VALID",
            },
          });
        }
      }

      return {
        order,
        token,
        eventName: event.name,
      };
    });

    // Send confirmation email (console simulation only; never logs PII to DB audit logs)
    await sendOrderConfirmationEmail({
      buyerEmail: parsed.data.buyerEmail,
      buyerName: parsed.data.buyerName,
      eventName: result.eventName,
      rawToken: result.token,
      ticketCount: totalRequestedTickets,
    });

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
