"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { logger } from "@/lib/logger";
import {
  vendorCreateSchema,
  vendorUpdateSchema,
  vendorStatusUpdateSchema,
  expenseCreateSchema,
  expenseUpdateSchema,
  budgetPlanUpdateSchema,
  eventBudgetUpdateSchema,
  type VendorStatus,
  type BudgetCategory,
} from "./schemas";

function revalidateEventVendorPaths(eventId: string) {
  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/vendors`);
  revalidatePath(`/dashboard/events/${eventId}/budget`);
  revalidatePath("/dashboard/calendar");
}

/**
 * Server action to create a new vendor for an event.
 */
export async function createVendorAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = vendorCreateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid vendor details" };
    }

    const data = result.data;

    const event = await prisma.event.findUnique({
      where: { id: data.eventId },
      include: { members: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(user, "vendor:create", event)) {
      return { success: false, error: "Unauthorized: You cannot add vendors for this event." };
    }

    const vendor = await prisma.vendor.create({
      data: {
        eventId: data.eventId,
        name: data.name,
        serviceType: data.serviceType,
        customServiceLabel: data.customServiceLabel || null,
        contactName: data.contactName || null,
        email: data.email || null,
        phone: data.phone || null,
        costPaise: data.costPaise,
        paidPaise: data.paidPaise,
        paymentDueDate: data.paymentDueDate ? new Date(data.paymentDueDate) : null,
        status: data.status,
        budgetCategory: data.budgetCategory as BudgetCategory | null,
        notes: data.notes || null,
        createdById: user.id,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true, vendor };
  } catch (error) {
    logger.error("createVendorAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to create vendor" };
  }
}

/**
 * Server action to update an existing vendor.
 */
export async function updateVendorAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = vendorUpdateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid vendor details" };
    }

    const data = result.data;

    const existing = await prisma.vendor.findUnique({
      where: { id: data.id },
      include: { event: { include: { members: true } } },
    });

    if (!existing || existing.eventId !== data.eventId) {
      return { success: false, error: "Vendor not found" };
    }

    if (!can(user, "vendor:update", existing.event)) {
      return { success: false, error: "Unauthorized: You cannot edit vendors for this event." };
    }

    // AuditLog if paidPaise changed (old & new amounts ONLY, strictly NO contact details)
    if (existing.paidPaise !== data.paidPaise) {
      await logAuditEvent(
        user.id,
        "VENDOR_PAID_CHANGED",
        "VENDOR",
        existing.id,
        {
          eventId: data.eventId,
          previousPaidPaise: existing.paidPaise,
          newPaidPaise: data.paidPaise,
        }
      );
    }

    const updated = await prisma.vendor.update({
      where: { id: data.id },
      data: {
        name: data.name,
        serviceType: data.serviceType,
        customServiceLabel: data.customServiceLabel || null,
        contactName: data.contactName || null,
        email: data.email || null,
        phone: data.phone || null,
        costPaise: data.costPaise,
        paidPaise: data.paidPaise,
        paymentDueDate: data.paymentDueDate ? new Date(data.paymentDueDate) : null,
        status: data.status,
        budgetCategory: data.budgetCategory as BudgetCategory | null,
        notes: data.notes || null,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true, vendor: updated };
  } catch (error) {
    logger.error("updateVendorAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to update vendor" };
  }
}

/**
 * Server action to update a vendor's status from the list.
 */
export async function updateVendorStatusAction(vendorId: string, eventId: string, status: VendorStatus) {
  try {
    const user = await requireUser();
    const result = vendorStatusUpdateSchema.safeParse({ id: vendorId, eventId, status });
    if (!result.success) {
      return { success: false, error: "Invalid status" };
    }

    const existing = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { event: { include: { members: true } } },
    });

    if (!existing || existing.eventId !== eventId) {
      return { success: false, error: "Vendor not found" };
    }

    if (!can(user, "vendor:update", existing.event)) {
      return { success: false, error: "Unauthorized: You cannot update vendor status for this event." };
    }

    await prisma.vendor.update({
      where: { id: vendorId },
      data: { status },
    });

    revalidateEventVendorPaths(eventId);
    return { success: true };
  } catch (error) {
    logger.error("updateVendorStatusAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to update vendor status" };
  }
}

/**
 * Server action to delete a vendor.
 */
export async function deleteVendorAction(vendorId: string, eventId: string) {
  try {
    const user = await requireUser();
    const existing = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { event: { include: { members: true } } },
    });

    if (!existing || existing.eventId !== eventId) {
      return { success: false, error: "Vendor not found" };
    }

    if (!can(user, "vendor:delete", existing.event)) {
      return { success: false, error: "Unauthorized: You cannot delete vendors for this event." };
    }

    await prisma.vendor.delete({
      where: { id: vendorId },
    });

    // AuditLog entry for VENDOR_DELETED (non-PII metadata only)
    await logAuditEvent(
      user.id,
      "VENDOR_DELETED",
      "VENDOR",
      vendorId,
      {
        eventId,
        serviceType: existing.serviceType,
        costPaise: existing.costPaise,
        paidPaise: existing.paidPaise,
        status: existing.status,
      }
    );

    revalidateEventVendorPaths(eventId);
    return { success: true };
  } catch (error) {
    logger.error("deleteVendorAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete vendor" };
  }
}

/**
 * Server action to create an expense.
 */
export async function createExpenseAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = expenseCreateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid expense details" };
    }

    const data = result.data;

    const event = await prisma.event.findUnique({
      where: { id: data.eventId },
      include: { members: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(user, "expense:create", event)) {
      return { success: false, error: "Unauthorized: You cannot add expenses for this event." };
    }

    const expense = await prisma.expense.create({
      data: {
        eventId: data.eventId,
        category: data.category as BudgetCategory,
        description: data.description,
        amountPaise: data.amountPaise,
        spentOn: new Date(data.spentOn),
        notes: data.notes || null,
        createdById: user.id,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true, expense };
  } catch (error) {
    logger.error("createExpenseAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to create expense" };
  }
}

/**
 * Server action to update an expense.
 */
export async function updateExpenseAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = expenseUpdateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid expense details" };
    }

    const data = result.data;

    const existing = await prisma.expense.findUnique({
      where: { id: data.id },
      include: { event: { include: { members: true } } },
    });

    if (!existing || existing.eventId !== data.eventId) {
      return { success: false, error: "Expense not found" };
    }

    if (!can(user, "expense:update", existing.event)) {
      return { success: false, error: "Unauthorized: You cannot edit expenses for this event." };
    }

    const updated = await prisma.expense.update({
      where: { id: data.id },
      data: {
        category: data.category as BudgetCategory,
        description: data.description,
        amountPaise: data.amountPaise,
        spentOn: new Date(data.spentOn),
        notes: data.notes || null,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true, expense: updated };
  } catch (error) {
    logger.error("updateExpenseAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to update expense" };
  }
}

/**
 * Server action to delete an expense.
 */
export async function deleteExpenseAction(expenseId: string, eventId: string) {
  try {
    const user = await requireUser();
    const existing = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: { event: { include: { members: true } } },
    });

    if (!existing || existing.eventId !== eventId) {
      return { success: false, error: "Expense not found" };
    }

    if (!can(user, "expense:delete", existing.event)) {
      return { success: false, error: "Unauthorized: You cannot delete expenses for this event." };
    }

    await prisma.expense.delete({
      where: { id: expenseId },
    });

    // AuditLog entry for EXPENSE_DELETED
    await logAuditEvent(
      user.id,
      "EXPENSE_DELETED",
      "EXPENSE",
      expenseId,
      {
        eventId,
        category: existing.category,
        amountPaise: existing.amountPaise,
      }
    );

    revalidateEventVendorPaths(eventId);
    return { success: true };
  } catch (error) {
    logger.error("deleteExpenseAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete expense" };
  }
}

/**
 * Server action to update a category's planned budget.
 */
export async function upsertBudgetPlanAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = budgetPlanUpdateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid plan details" };
    }

    const data = result.data;

    const event = await prisma.event.findUnique({
      where: { id: data.eventId },
      include: { members: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(user, "budget:update", event)) {
      return { success: false, error: "Unauthorized: You cannot update budget plans for this event." };
    }

    await prisma.budgetPlan.upsert({
      where: {
        eventId_category: {
          eventId: data.eventId,
          category: data.category as BudgetCategory,
        },
      },
      update: {
        plannedPaise: data.plannedPaise,
      },
      create: {
        eventId: data.eventId,
        category: data.category as BudgetCategory,
        plannedPaise: data.plannedPaise,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true };
  } catch (error) {
    logger.error("upsertBudgetPlanAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to save budget plan" };
  }
}

/**
 * Server action to update an event's total budget.
 */
export async function updateEventTotalBudgetAction(rawInput: unknown) {
  try {
    const user = await requireUser();
    const result = eventBudgetUpdateSchema.safeParse(rawInput);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message || "Invalid budget details" };
    }

    const data = result.data;

    const event = await prisma.event.findUnique({
      where: { id: data.eventId },
      include: { members: true },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    if (!can(user, "budget:update", event)) {
      return { success: false, error: "Unauthorized: You cannot update the total budget for this event." };
    }

    const previousBudgetPaise = event.totalBudgetPaise;
    const newBudgetPaise = data.totalBudgetPaise !== undefined ? data.totalBudgetPaise : null;

    if (previousBudgetPaise !== newBudgetPaise) {
      await logAuditEvent(
        user.id,
        "EVENT_BUDGET_CHANGED",
        "EVENT",
        data.eventId,
        {
          previousBudgetPaise,
          newBudgetPaise,
        }
      );
    }

    await prisma.event.update({
      where: { id: data.eventId },
      data: {
        totalBudgetPaise: newBudgetPaise,
      },
    });

    revalidateEventVendorPaths(data.eventId);
    return { success: true };
  } catch (error) {
    logger.error("updateEventTotalBudgetAction error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : "Failed to update event budget" };
  }
}
