"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logger } from "@/lib/logger";

export async function dismissNudgeAction(input: {
  eventId: string;
  nudgeKey: string;
}) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: { members: true },
    });

    if (!event || !can(user, "nudges.view", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const dismissedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days dismissal

    await prisma.nudgeDismissal.upsert({
      where: {
        userId_eventId_nudgeKey: {
          userId: user.id,
          eventId: input.eventId,
          nudgeKey: input.nudgeKey,
        },
      },
      create: {
        userId: user.id,
        eventId: input.eventId,
        nudgeKey: input.nudgeKey,
        dismissedUntil,
      },
      update: {
        dismissedUntil,
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    return { success: true };
  } catch (error) {
    logger.error("[dismissNudgeAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to dismiss nudge." };
  }
}
