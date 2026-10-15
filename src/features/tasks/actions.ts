"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import {
  taskCreateSchema,
  taskUpdateSchema,
  taskStatusChangeSchema,
} from "./schemas";
import { dispatchNotification } from "@/features/notifications/service";

export async function createTaskAction(rawInput: unknown) {
  try {
    const parseResult = taskCreateSchema.safeParse(rawInput);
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
    if (!can(user, "task:create", event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can create tasks.",
      };
    }

    // Assignee validation: If specified, assignee must be an event member
    if (input.assigneeId) {
      const isMember = event.members.some((m) => m.userId === input.assigneeId);
      if (!isMember) {
        return {
          success: false,
          error: "Assignee must belong to the same event.",
        };
      }
    }

    const deadline = input.deadline ? new Date(input.deadline) : null;
    const completedAt = input.status === "COMPLETED" ? new Date() : null;

    const task = await prisma.task.create({
      data: {
        eventId: input.eventId,
        title: input.title,
        description: input.description || null,
        assigneeId: input.assigneeId || null,
        deadline,
        priority: input.priority,
        status: input.status,
        completedAt,
        createdById: user.id,
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    revalidatePath(`/dashboard/events/${input.eventId}/tasks`);

    if (task.assigneeId && task.assigneeId !== user.id) {
      void dispatchNotification("TASK_ASSIGNED_TO_YOU", {
        eventId: input.eventId,
        assigneeId: task.assigneeId,
        taskTitle: task.title,
      });
    }

    return { success: true, task };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create task";
    return { success: false, error: message };
  }
}

export async function updateTaskAction(rawInput: unknown) {
  try {
    const parseResult = taskUpdateSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input data",
      };
    }

    const input = parseResult.data;
    const user = await requireUser();

    const existingTask = await prisma.task.findUnique({
      where: { id: input.taskId },
      include: {
        event: {
          include: {
            members: true,
          },
        },
      },
    });

    if (!existingTask || existingTask.eventId !== input.eventId) {
      return { success: false, error: "Task not found" };
    }

    // Permission check: OWNER or MANAGER
    if (!can(user, "task:update", existingTask.event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can edit task details.",
      };
    }

    // Assignee validation: If specified, assignee must be an event member
    if (input.assigneeId) {
      const isMember = existingTask.event.members.some(
        (m) => m.userId === input.assigneeId
      );
      if (!isMember) {
        return {
          success: false,
          error: "Assignee must belong to the same event.",
        };
      }
    }

    const deadline = input.deadline ? new Date(input.deadline) : null;
    let completedAt = existingTask.completedAt;

    if (input.status === "COMPLETED" && existingTask.status !== "COMPLETED") {
      completedAt = new Date();
    } else if (input.status !== "COMPLETED") {
      completedAt = null;
    }

    const updatedTask = await prisma.task.update({
      where: { id: input.taskId },
      data: {
        title: input.title,
        description: input.description || null,
        assigneeId: input.assigneeId || null,
        deadline,
        priority: input.priority,
        status: input.status,
        completedAt,
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    revalidatePath(`/dashboard/events/${input.eventId}/tasks`);

    if (
      updatedTask.assigneeId &&
      updatedTask.assigneeId !== existingTask.assigneeId &&
      updatedTask.assigneeId !== user.id
    ) {
      void dispatchNotification("TASK_ASSIGNED_TO_YOU", {
        eventId: input.eventId,
        assigneeId: updatedTask.assigneeId,
        taskTitle: updatedTask.title,
      });
    }

    return { success: true, task: updatedTask };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update task";
    return { success: false, error: message };
  }
}

export async function quickUpdateTaskStatusAction(rawInput: unknown) {
  try {
    const parseResult = taskStatusChangeSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input data",
      };
    }

    const input = parseResult.data;
    const user = await requireUser();

    const existingTask = await prisma.task.findUnique({
      where: { id: input.taskId },
      include: {
        event: {
          include: {
            members: true,
          },
        },
      },
    });

    if (!existingTask || existingTask.eventId !== input.eventId) {
      return { success: false, error: "Task not found" };
    }

    // Permission check:
    // OWNER or MANAGER: full access
    // VOLUNTEER: only tasks assigned to them
    // FINANCE & GUEST_MANAGER: view only
    const allowed = can(user, "task:status_change", {
      ...existingTask.event,
      assigneeId: existingTask.assigneeId,
    });

    if (!allowed) {
      return {
        success: false,
        error: "Unauthorized: You do not have permission to update this task status.",
      };
    }

    let completedAt = existingTask.completedAt;
    if (input.status === "COMPLETED" && existingTask.status !== "COMPLETED") {
      completedAt = new Date();
    } else if (input.status !== "COMPLETED") {
      completedAt = null;
    }

    const updatedTask = await prisma.task.update({
      where: { id: input.taskId },
      data: {
        status: input.status,
        completedAt,
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    revalidatePath(`/dashboard/events/${input.eventId}`);
    revalidatePath(`/dashboard/events/${input.eventId}/tasks`);

    return { success: true, task: updatedTask };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update task status";
    return { success: false, error: message };
  }
}

export async function deleteTaskAction(taskId: string, eventId: string) {
  try {
    if (!taskId || !eventId) {
      return { success: false, error: "Task ID and Event ID are required" };
    }

    const user = await requireUser();

    const existingTask = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        event: {
          include: {
            members: true,
          },
        },
      },
    });

    if (!existingTask || existingTask.eventId !== eventId) {
      return { success: false, error: "Task not found" };
    }

    // Permission check: OWNER or MANAGER
    if (!can(user, "task:delete", existingTask.event)) {
      return {
        success: false,
        error: "Unauthorized: Only Event Owner or Manager can delete tasks.",
      };
    }

    // Delete task
    await prisma.task.delete({
      where: { id: taskId },
    });

    // Write audit log entry
    await logAuditEvent({
      userId: user.id,
      action: "TASK_DELETED",
      entityType: "TASK",
      entityId: taskId,
      metadata: {
        eventId,
        title: existingTask.title,
        priority: existingTask.priority,
        status: existingTask.status,
        assigneeId: existingTask.assigneeId,
      },
    });

    revalidatePath(`/dashboard/events/${eventId}`);
    revalidatePath(`/dashboard/events/${eventId}/tasks`);

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete task";
    return { success: false, error: message };
  }
}
