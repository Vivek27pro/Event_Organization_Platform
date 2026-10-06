import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";

export interface LogAuditOptions {
  userId?: string | null;
  action: "EVENT_PUBLISHED" | "EVENT_CANCELLED" | "EVENT_DELETED" | string;
  entityType: "EVENT" | string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Creates an immutable AuditLog entry in the database.
 */
export async function logAuditEvent(options: LogAuditOptions) {
  try {
    return await prisma.auditLog.create({
      data: {
        userId: options.userId || null,
        action: options.action,
        entityType: options.entityType,
        entityId: options.entityId,
        metadata: options.metadata || Prisma.JsonNull,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
    // Non-blocking in background, but logged to stderr
    return null;
  }
}
