"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { storage } from "@/lib/storage";
import {
  updateDocumentSchema,
  deleteDocumentSchema,
} from "./schemas";

export interface DocumentActionResult<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

/**
 * Updates a document's metadata (title, category, vendor link).
 * Only OWNER and MANAGER can perform updates.
 */
export async function updateDocumentAction(
  rawData: unknown
): Promise<DocumentActionResult> {
  try {
    const parseRes = updateDocumentSchema.safeParse(rawData);
    if (!parseRes.success) {
      return {
        success: false,
        error: parseRes.error.issues[0]?.message || "Invalid input data",
      };
    }

    const { documentId, title, category, vendorId } = parseRes.data;
    const user = await requireUser();

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        event: {
          include: { members: true },
        },
      },
    });

    if (!doc) {
      return { success: false, error: "Document not found" };
    }

    if (!can(user, "document:update", doc.event)) {
      return {
        success: false,
        error: "Unauthorized: You do not have permission to edit documents.",
      };
    }

    // If vendorId is provided, verify it belongs to this event
    if (vendorId) {
      const vendor = await prisma.vendor.findFirst({
        where: { id: vendorId, eventId: doc.eventId },
      });
      if (!vendor) {
        return { success: false, error: "Selected vendor does not belong to this event" };
      }
    }

    const updated = await prisma.document.update({
      where: { id: documentId },
      data: {
        title,
        category,
        vendorId: vendorId || null,
      },
    });

    revalidatePath(`/dashboard/events/${doc.eventId}/documents`);
    revalidatePath(`/dashboard/events/${doc.eventId}/vendors`);

    return {
      success: true,
      message: "Document updated successfully.",
      data: updated,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: (err as Error)?.message || "Failed to update document",
    };
  }
}

/**
 * Deletes a document, removing both the file on disk and the database row.
 * Creates an AuditLog entry with category only (never filenames or contents).
 * Only OWNER and MANAGER can delete documents.
 */
export async function deleteDocumentAction(
  rawData: unknown
): Promise<DocumentActionResult> {
  try {
    const parseRes = deleteDocumentSchema.safeParse(rawData);
    if (!parseRes.success) {
      return {
        success: false,
        error: parseRes.error.issues[0]?.message || "Invalid input data",
      };
    }

    const { documentId } = parseRes.data;
    const user = await requireUser();

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        event: {
          include: { members: true },
        },
      },
    });

    if (!doc) {
      return { success: false, error: "Document not found" };
    }

    if (!can(user, "document:delete", doc.event)) {
      return {
        success: false,
        error: "Unauthorized: You do not have permission to delete documents.",
      };
    }

    // Delete file from disk storage
    try {
      await storage.delete(doc.storageKey);
    } catch {
      // Continue even if file was already missing
    }

    // Delete document row from DB
    await prisma.document.delete({
      where: { id: documentId },
    });

    // AuditLog entry: category only, strictly no filename or file contents
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "DOCUMENT_DELETED",
        entityType: "DOCUMENT",
        entityId: doc.id,
        metadata: {
          eventId: doc.eventId,
          category: doc.category,
        },
      },
    });

    revalidatePath(`/dashboard/events/${doc.eventId}/documents`);
    revalidatePath(`/dashboard/events/${doc.eventId}/vendors`);
    revalidatePath(`/dashboard/events/${doc.eventId}`);

    return {
      success: true,
      message: "Document deleted successfully.",
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: (err as Error)?.message || "Failed to delete document",
    };
  }
}
