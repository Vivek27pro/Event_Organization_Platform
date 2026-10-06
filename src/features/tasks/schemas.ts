import { z } from "zod";
import { TaskPriority, TaskStatus } from "@prisma/client";

export const taskCreateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Title must be 200 characters or fewer"),
  description: z.string().trim().max(2000, "Description must be 2000 characters or fewer").optional().nullable(),
  assigneeId: z.string().trim().optional().nullable(),
  deadline: z.string().optional().nullable(), // ISO string from date/time input
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  status: z.nativeEnum(TaskStatus).default(TaskStatus.TODO),
});

export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

export const taskUpdateSchema = z.object({
  taskId: z.string().min(1, "Task ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Title must be 200 characters or fewer"),
  description: z.string().trim().max(2000, "Description must be 2000 characters or fewer").optional().nullable(),
  assigneeId: z.string().trim().optional().nullable(),
  deadline: z.string().optional().nullable(),
  priority: z.nativeEnum(TaskPriority),
  status: z.nativeEnum(TaskStatus),
});

export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

export const taskStatusChangeSchema = z.object({
  taskId: z.string().min(1, "Task ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  status: z.nativeEnum(TaskStatus),
});

export type TaskStatusChangeInput = z.infer<typeof taskStatusChangeSchema>;
