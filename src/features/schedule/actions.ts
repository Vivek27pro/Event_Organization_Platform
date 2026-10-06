"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import {
  scheduleItemCreateSchema,
  scheduleItemUpdateSchema,
} from "./schemas";

export async function createScheduleItemAction(rawInput: unknown) {
  try {
    const parseResult = scheduleItemCreateSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input data",
      };
    }

    const input = parseResult.data;
    const user = await requireUser();

    // Fetch event and its members
    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        members: true,
      },
    });

    if (!event) {
      return { success: false, error: "Event not found" };
    }

    // Permission check: OWNER or MANAGER
    if (!can(user, "schedule:create", event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can add schedule items.",
      };
    }

    const startsAt = new Date(input.startsAt);
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;

    const scheduleItem = await prisma.scheduleItem.create({
      data: {
        eventId: input.eventId,
        title: input.title,
        description: input.description || null,
        startsAt,
        endsAt,
        location: input.location || null,
        speaker: input.speaker || null,
        sortOrder: input.sortOrder ?? 0,
        createdById: user.id,
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    revalidatePath(`/dashboard/events/${input.eventId}/schedule`);
    revalidatePath(`/dashboard/calendar`);

    return { success: true, scheduleItem };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create schedule item";
    return { success: false, error: message };
  }
}

export async function updateScheduleItemAction(rawInput: unknown) {
  try {
    const parseResult = scheduleItemUpdateSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input data",
      };
    }

    const input = parseResult.data;
    const user = await requireUser();

    const existingItem = await prisma.scheduleItem.findUnique({
      where: { id: input.itemId },
      include: {
        event: {
          include: {
            members: true,
          },
        },
      },
    });

    if (!existingItem || existingItem.eventId !== input.eventId) {
      return { success: false, error: "Schedule item not found" };
    }

    // Permission check: OWNER or MANAGER
    if (!can(user, "schedule:update", existingItem.event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can edit schedule items.",
      };
    }

    const startsAt = new Date(input.startsAt);
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;

    const updatedItem = await prisma.scheduleItem.update({
      where: { id: input.itemId },
      data: {
        title: input.title,
        description: input.description || null,
        startsAt,
        endsAt,
        location: input.location || null,
        speaker: input.speaker || null,
        sortOrder: input.sortOrder ?? 0,
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    revalidatePath(`/dashboard/events/${input.eventId}/schedule`);
    revalidatePath(`/dashboard/calendar`);

    return { success: true, scheduleItem: updatedItem };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update schedule item";
    return { success: false, error: message };
  }
}

export async function deleteScheduleItemAction(itemId: string, eventId: string) {
  try {
    if (!itemId || !eventId) {
      return { success: false, error: "Item ID and Event ID are required" };
    }

    const user = await requireUser();

    const existingItem = await prisma.scheduleItem.findUnique({
      where: { id: itemId },
      include: {
        event: {
          include: {
            members: true,
          },
        },
      },
    });

    if (!existingItem || existingItem.eventId !== eventId) {
      return { success: false, error: "Schedule item not found" };
    }

    // Permission check: OWNER or MANAGER
    if (!can(user, "schedule:delete", existingItem.event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can delete schedule items.",
      };
    }

    // Delete schedule item
    await prisma.scheduleItem.delete({
      where: { id: itemId },
    });

    // Write audit log entry
    await logAuditEvent({
      userId: user.id,
      action: "SCHEDULE_ITEM_DELETED",
      entityType: "SCHEDULE_ITEM",
      entityId: itemId,
      metadata: {
        eventId,
        title: existingItem.title,
        startsAt: existingItem.startsAt.toISOString(),
      },
    });

    revalidatePath(`/dashboard/events/${eventId}`);
    revalidatePath(`/dashboard/events/${eventId}/schedule`);
    revalidatePath(`/dashboard/calendar`);

    return { success: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete schedule item";
    return { success: false, error: message };
  }
}
