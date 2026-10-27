import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { logger } from "@/lib/logger";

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
export async function logAuditEvent(
  optionsOrUserId: LogAuditOptions | string | null | undefined,
  action?: string,
  entityType?: string,
  entityId?: string,
  metadata?: Prisma.InputJsonValue
) {
  let opts: LogAuditOptions;
  if (typeof optionsOrUserId === "object" && optionsOrUserId !== null) {
    opts = optionsOrUserId;
  } else {
    opts = {
      userId: optionsOrUserId || null,
      action: action || "",
      entityType: entityType || "",
      entityId: entityId || "",
      metadata,
    };
  }

  try {
    return await prisma.auditLog.create({
      data: {
        userId: opts.userId || null,
        action: opts.action,
        entityType: opts.entityType,
        entityId: opts.entityId,
        metadata: opts.metadata || Prisma.JsonNull,
      },
    });
  } catch (err) {
    logger.error("Failed to write audit log", {
      error: err instanceof Error ? err.message : String(err),
    });
    // Non-blocking in background, but logged to stderr
    return null;
  }
}
