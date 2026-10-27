"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { logger } from "@/lib/logger";

export interface ToggleExploreInput {
  eventId: string;
  listedInExplore: boolean;
}

export async function toggleExploreListingAction(input: ToggleExploreInput) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        members: true,
      },
    });

    if (!event) {
      return { success: false, error: "Event not found." };
    }

    // Role check: Only OWNER and MANAGER can manage explore listing
    if (!can(user, "explore.manage", event)) {
      return { success: false, error: "Forbidden: Only OWNER and MANAGER can change Explore listing." };
    }

    if (input.listedInExplore) {
      // Must be PUBLISHED
      if (event.status !== "PUBLISHED") {
        return {
          success: false,
          error: "Event must be PUBLISHED before it can be listed on Explore.",
        };
      }

      // Visibility must be PUBLIC
      if (event.visibility !== "PUBLIC") {
        return {
          success: false,
          error: `Event visibility must be PUBLIC (currently ${event.visibility}) to be listed on Explore.`,
        };
      }

      // Must not be suspended
      if (event.suspendedAt) {
        return {
          success: false,
          error: "Suspended events cannot be listed on Explore.",
        };
      }
    }

    const updated = await prisma.event.update({
      where: { id: event.id },
      data: {
        listedInExplore: input.listedInExplore,
      },
    });

    // Record audit log: event id only, no PII
    await logAuditEvent({
      userId: user.id,
      action: "explore.managed",
      entityType: "EVENT",
      entityId: event.id,
      metadata: {
        listedInExplore: input.listedInExplore,
      },
    });

    revalidatePath(`/dashboard/events/${event.id}/settings`);
    revalidatePath("/explore");
    revalidatePath("/sitemap.xml");

    return {
      success: true,
      listedInExplore: updated.listedInExplore,
    };
  } catch (error) {
    logger.error("[toggleExploreListingAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to update Explore listing setting." };
  }
}
