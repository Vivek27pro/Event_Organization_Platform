"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { dispatchNotification } from "@/features/notifications/service";
import { ReportStatus } from "@prisma/client";

// Rate limiting in-memory for admin actions: max 30 actions per minute per admin
const adminActionTimestamps = new Map<string, number[]>();

function checkAdminRateLimit(adminId: string): boolean {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxActions = 30;
  const timestamps = (adminActionTimestamps.get(adminId) || []).filter(
    (t) => now - t < windowMs
  );
  if (timestamps.length >= maxActions) {
    return false;
  }
  timestamps.push(now);
  adminActionTimestamps.set(adminId, timestamps);
  return true;
}

const reasonSchema = z
  .string()
  .trim()
  .min(3, "Reason must be at least 3 characters")
  .max(200, "Reason cannot exceed 200 characters");

const categoryNameSchema = z
  .string()
  .trim()
  .min(2, "Category name must be at least 2 characters")
  .max(40, "Category name cannot exceed 40 characters");

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Disables a user account.
 * Requires: ADMIN role, verified email, enabled account.
 * Safety rules:
 * - Admin cannot disable self.
 * - Admin cannot disable another ADMIN user from the panel (must demote via script first).
 * - There must always be at least one enabled admin.
 */
export async function disableUserAction(userId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    if (userId === admin.id) {
      return { success: false, error: "You cannot disable your own admin account." };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, globalRole: true, disabledAt: true },
    });

    if (!targetUser) {
      return { success: false, error: "User not found." };
    }

    if (targetUser.globalRole === "ADMIN") {
      return {
        success: false,
        error: "Admin accounts cannot be disabled from the panel; demote the user first.",
      };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        disabledAt: new Date(),
        disabledReason: reason,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_USER_DISABLED",
      entityType: "USER",
      entityId: userId,
      metadata: { reason },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to disable user";
    return { success: false, error: msg };
  }
}

/**
 * Re-enables a disabled user account.
 */
export async function enableUserAction(userId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, disabledAt: true },
    });

    if (!targetUser) {
      return { success: false, error: "User not found." };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        disabledAt: null,
        disabledReason: null,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_USER_ENABLED",
      entityType: "USER",
      entityId: userId,
      metadata: { reason },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to enable user";
    return { success: false, error: msg };
  }
}

/**
 * Suspends an event.
 * Blocks public access, tickets, RSVPs, check-in, and wizard changes.
 * Dispatches EVENT_SUSPENDED notification to event owner.
 */
export async function suspendEventAction(eventId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, name: true, ownerId: true },
    });

    if (!event) {
      return { success: false, error: "Event not found." };
    }

    await prisma.event.update({
      where: { id: eventId },
      data: {
        suspendedAt: new Date(),
        suspendedReason: reason,
      },
    });

    // Notify the event owner (generic notification, no admin reason exposed)
    await dispatchNotification("EVENT_SUSPENDED", {
      eventId: event.id,
      eventName: event.name,
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_EVENT_SUSPENDED",
      entityType: "EVENT",
      entityId: eventId,
      metadata: { reason },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/events");
    revalidatePath(`/dashboard/events/${eventId}`);
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to suspend event";
    return { success: false, error: msg };
  }
}

/**
 * Unsuspends a previously suspended event.
 * Restores public access and dispatches EVENT_UNSUSPENDED notification to owner.
 */
export async function unsuspendEventAction(eventId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, name: true, ownerId: true },
    });

    if (!event) {
      return { success: false, error: "Event not found." };
    }

    await prisma.event.update({
      where: { id: eventId },
      data: {
        suspendedAt: null,
        suspendedReason: null,
      },
    });

    // Notify the event owner
    await dispatchNotification("EVENT_UNSUSPENDED", {
      eventId: event.id,
      eventName: event.name,
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_EVENT_UNSUSPENDED",
      entityType: "EVENT",
      entityId: eventId,
      metadata: { reason },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/events");
    revalidatePath(`/dashboard/events/${eventId}`);
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to unsuspend event";
    return { success: false, error: msg };
  }
}

/**
 * Creates a system category.
 * Validates 2 to 40 characters and no duplicates.
 */
export async function createSystemCategoryAction(rawName: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const parseResult = categoryNameSchema.safeParse(rawName);
    if (!parseResult.success) {
      return { success: false, error: parseResult.error.issues[0]?.message };
    }
    const name = parseResult.data;
    const slug = slugify(name);

    if (!slug) {
      return { success: false, error: "Invalid category name." };
    }

    const existing = await prisma.eventCategory.findFirst({
      where: {
        OR: [
          { name: { equals: name, mode: "insensitive" } },
          { slug },
        ],
      },
    });

    if (existing) {
      return { success: false, error: "A category with this name or slug already exists." };
    }

    const category = await prisma.eventCategory.create({
      data: {
        name,
        slug,
        isSystem: true,
        isHidden: false,
        createdById: admin.id,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_CATEGORY_CREATED",
      entityType: "CATEGORY",
      entityId: category.id,
      metadata: { categoryName: category.name },
    });

    revalidatePath("/admin/categories");
    return { success: true, category };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create category";
    return { success: false, error: msg };
  }
}

/**
 * Renames an existing category.
 * Validates 2 to 40 characters and ensures unique name and slug.
 */
export async function renameCategoryAction(categoryId: string, rawNewName: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const parseResult = categoryNameSchema.safeParse(rawNewName);
    if (!parseResult.success) {
      return { success: false, error: parseResult.error.issues[0]?.message };
    }
    const newName = parseResult.data;
    const slug = slugify(newName);

    if (!slug) {
      return { success: false, error: "Invalid category name." };
    }

    const current = await prisma.eventCategory.findUnique({
      where: { id: categoryId },
    });
    if (!current) {
      return { success: false, error: "Category not found." };
    }

    // Check conflict with other categories
    const conflict = await prisma.eventCategory.findFirst({
      where: {
        id: { not: categoryId },
        OR: [
          { name: { equals: newName, mode: "insensitive" } },
          { slug },
        ],
      },
    });

    if (conflict) {
      return { success: false, error: "Another category with this name or slug already exists." };
    }

    await prisma.eventCategory.update({
      where: { id: categoryId },
      data: {
        name: newName,
        slug,
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_CATEGORY_RENAMED",
      entityType: "CATEGORY",
      entityId: categoryId,
      metadata: { oldName: current.name, newName },
    });

    revalidatePath("/admin/categories");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to rename category";
    return { success: false, error: msg };
  }
}

/**
 * Hides a category so it is not offered in the wizard for new events.
 * Existing events keep their category.
 * Requires typed reason (3-200 chars).
 */
export async function hideCategoryAction(categoryId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const category = await prisma.eventCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      return { success: false, error: "Category not found." };
    }

    await prisma.eventCategory.update({
      where: { id: categoryId },
      data: { isHidden: true },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_CATEGORY_HIDDEN",
      entityType: "CATEGORY",
      entityId: categoryId,
      metadata: { reason },
    });

    revalidatePath("/admin/categories");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to hide category";
    return { success: false, error: msg };
  }
}

/**
 * Unhides a previously hidden category.
 * Requires typed reason (3-200 chars).
 */
export async function unhideCategoryAction(categoryId: string, rawReason: string) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const category = await prisma.eventCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      return { success: false, error: "Category not found." };
    }

    await prisma.eventCategory.update({
      where: { id: categoryId },
      data: { isHidden: false },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_CATEGORY_UNHIDDEN",
      entityType: "CATEGORY",
      entityId: categoryId,
      metadata: { reason },
    });

    revalidatePath("/admin/categories");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to unhide category";
    return { success: false, error: msg };
  }
}

/**
 * Updates the status of an event report (REVIEWED | DISMISSED | ACTION_TAKEN).
 * Requires typed reason (3-200 chars).
 */
export async function updateReportStatusAction(
  reportId: string,
  newStatus: ReportStatus,
  rawReason: string
) {
  try {
    const admin = await requireAdmin();

    if (!checkAdminRateLimit(admin.id)) {
      return { success: false, error: "Too many admin actions. Please slow down." };
    }

    const reasonResult = reasonSchema.safeParse(rawReason);
    if (!reasonResult.success) {
      return { success: false, error: reasonResult.error.issues[0]?.message };
    }
    const reason = reasonResult.data;

    const allowedStatuses: ReportStatus[] = ["REVIEWED", "DISMISSED", "ACTION_TAKEN", "OPEN"];
    if (!allowedStatuses.includes(newStatus)) {
      return { success: false, error: "Invalid report status." };
    }

    const report = await prisma.report.findUnique({
      where: { id: reportId },
    });
    if (!report) {
      return { success: false, error: "Report not found." };
    }

    await prisma.report.update({
      where: { id: reportId },
      data: {
        status: newStatus,
        reviewedById: admin.id,
        reviewedAt: new Date(),
      },
    });

    await logAuditEvent({
      userId: admin.id,
      action: `ADMIN_REPORT_${newStatus}`,
      entityType: "REPORT",
      entityId: reportId,
      metadata: { status: newStatus, reason },
    });

    revalidatePath("/admin/reports");
    revalidatePath("/admin");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update report status";
    return { success: false, error: msg };
  }
}
