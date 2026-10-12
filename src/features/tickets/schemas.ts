import { z } from "zod";
import {
  MAX_TICKET_PRICE_PAISE,
  MAX_TICKETS_PER_ORDER,
  MAX_TICKET_QUANTITY_TOTAL,
} from "./validation";

export const CreateTicketTypeSchema = z
  .object({
    eventId: z.string().min(1, "Event ID is required"),
    name: z
      .string()
      .min(1, "Name is required")
      .max(80, "Name must be 80 characters or less")
      .trim(),
    description: z
      .string()
      .max(500, "Description must be 500 characters or less")
      .trim()
      .optional()
      .nullable(),
    pricePaise: z
      .number()
      .int("Price must be a whole integer in paise")
      .min(0, "Price cannot be negative")
      .max(
        MAX_TICKET_PRICE_PAISE,
        `Price cannot exceed ₹1,00,000 (${MAX_TICKET_PRICE_PAISE} paise)`
      )
      .default(0),
    quantityTotal: z
      .number()
      .int("Quantity must be an integer")
      .min(1, "Total quantity must be at least 1")
      .max(
        MAX_TICKET_QUANTITY_TOTAL,
        `Total quantity cannot exceed ${MAX_TICKET_QUANTITY_TOTAL}`
      ),
    maxPerOrder: z
      .number()
      .int("Max per order must be an integer")
      .min(1, "Max per order must be at least 1")
      .max(
        MAX_TICKETS_PER_ORDER,
        `Max per order cannot exceed ${MAX_TICKETS_PER_ORDER}`
      )
      .default(10),
    saleStartsAt: z.string().datetime().optional().nullable(),
    saleEndsAt: z.string().datetime().optional().nullable(),
    benefits: z
      .array(
        z
          .string()
          .max(100, "Benefit item must be 100 characters or less")
          .trim()
      )
      .max(10, "Maximum 10 benefits allowed")
      .optional()
      .default([]),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.saleStartsAt && data.saleEndsAt) {
        return new Date(data.saleEndsAt).getTime() >= new Date(data.saleStartsAt).getTime();
      }
      return true;
    },
    {
      message: "Sale end date must be on or after sale start date",
      path: ["saleEndsAt"],
    }
  );

export const UpdateTicketTypeSchema = z
  .object({
    id: z.string().min(1, "Ticket type ID is required"),
    eventId: z.string().min(1, "Event ID is required"),
    name: z
      .string()
      .min(1, "Name is required")
      .max(80, "Name must be 80 characters or less")
      .trim(),
    description: z
      .string()
      .max(500, "Description must be 500 characters or less")
      .trim()
      .optional()
      .nullable(),
    pricePaise: z
      .number()
      .int("Price must be an integer in paise")
      .min(0, "Price cannot be negative")
      .max(MAX_TICKET_PRICE_PAISE),
    quantityTotal: z
      .number()
      .int("Quantity must be an integer")
      .min(1, "Total quantity must be at least 1")
      .max(MAX_TICKET_QUANTITY_TOTAL),
    maxPerOrder: z
      .number()
      .int()
      .min(1)
      .max(MAX_TICKETS_PER_ORDER),
    saleStartsAt: z.string().datetime().optional().nullable(),
    saleEndsAt: z.string().datetime().optional().nullable(),
    benefits: z
      .array(z.string().max(100).trim())
      .max(10)
      .optional()
      .default([]),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.saleStartsAt && data.saleEndsAt) {
        return new Date(data.saleEndsAt).getTime() >= new Date(data.saleStartsAt).getTime();
      }
      return true;
    },
    {
      message: "Sale end date must be on or after sale start date",
      path: ["saleEndsAt"],
    }
  );

export const CreateFreeOrderSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  buyerName: z
    .string()
    .min(1, "Name is required")
    .max(120, "Name must be 120 characters or less")
    .trim(),
  buyerEmail: z
    .string()
    .min(1, "Email is required")
    .email("Please provide a valid email address")
    .trim()
    .toLowerCase(),
  buyerPhone: z
    .string()
    .max(30, "Phone number must be 30 characters or less")
    .trim()
    .optional()
    .nullable(),
  items: z
    .array(
      z.object({
        ticketTypeId: z.string().min(1, "Ticket type ID is required"),
        quantity: z
          .number()
          .int()
          .min(1, "Quantity must be at least 1")
          .max(MAX_TICKETS_PER_ORDER, `Quantity cannot exceed ${MAX_TICKETS_PER_ORDER}`),
      })
    )
    .min(1, "At least one ticket must be selected")
    .max(10, "Order item types exceeded"),
  idempotencyKey: z
    .string()
    .min(10, "Idempotency key required")
    .max(100),
  honeypot: z.string().optional(),
});

export const UpdateContactEmailSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  contactEmail: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .or(z.literal(""))
    .nullable(),
});

export const UpdateTicketHolderNameSchema = z.object({
  orderToken: z.string().min(16, "Invalid order access token"),
  ticketId: z.string().min(1, "Ticket ID is required"),
  holderName: z
    .string()
    .trim()
    .min(1, "Holder name cannot be empty")
    .max(80, "Holder name must be 80 characters or less")
    .refine((val) => !/[<>]/.test(val), {
      message: "Holder name must be plain text without HTML characters",
    }),
});

export const RequestTicketLookupSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .max(120, "Email must be 120 characters or less"),
  honeypot: z.string().optional(),
});

export type CreateTicketTypeInput = z.infer<typeof CreateTicketTypeSchema>;
export type UpdateTicketTypeInput = z.infer<typeof UpdateTicketTypeSchema>;
export type CreateFreeOrderInput = z.infer<typeof CreateFreeOrderSchema>;
export type UpdateContactEmailInput = z.infer<typeof UpdateContactEmailSchema>;
export type UpdateTicketHolderNameInput = z.infer<typeof UpdateTicketHolderNameSchema>;
export type RequestTicketLookupInput = z.infer<typeof RequestTicketLookupSchema>;
