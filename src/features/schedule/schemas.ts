import { z } from "zod";

export const scheduleItemCreateSchema = z
  .object({
    eventId: z.string().min(1, "Event ID is required"),
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(200, "Title must be 200 characters or fewer"),
    description: z.string().trim().max(2000).optional().nullable(),
    startsAt: z.string().min(1, "Start time is required"),
    endsAt: z.string().optional().nullable(),
    location: z.string().trim().max(200).optional().nullable(),
    speaker: z.string().trim().max(200).optional().nullable(),
    sortOrder: z.coerce.number().int().default(0),
  })
  .refine(
    (data) => {
      if (!data.endsAt || !data.startsAt) return true;
      return new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime();
    },
    {
      message: "End time must be after start time",
      path: ["endsAt"],
    }
  );

export type ScheduleItemCreateInput = z.infer<typeof scheduleItemCreateSchema>;

export const scheduleItemUpdateSchema = z
  .object({
    itemId: z.string().min(1, "Item ID is required"),
    eventId: z.string().min(1, "Event ID is required"),
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(200, "Title must be 200 characters or fewer"),
    description: z.string().trim().max(2000).optional().nullable(),
    startsAt: z.string().min(1, "Start time is required"),
    endsAt: z.string().optional().nullable(),
    location: z.string().trim().max(200).optional().nullable(),
    speaker: z.string().trim().max(200).optional().nullable(),
    sortOrder: z.coerce.number().int().default(0),
  })
  .refine(
    (data) => {
      if (!data.endsAt || !data.startsAt) return true;
      return new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime();
    },
    {
      message: "End time must be after start time",
      path: ["endsAt"],
    }
  );

export type ScheduleItemUpdateInput = z.infer<typeof scheduleItemUpdateSchema>;

/**
 * Checks if a schedule item falls outside the event's start/end dates.
 * Returns a warning message if outside, but does not block saving.
 */
export function checkScheduleBounds(
  startsAt: Date | string,
  endsAt?: Date | string | null,
  eventStartsAt?: Date | string | null,
  eventEndsAt?: Date | string | null
): { isOutside: boolean; warning?: string } {
  if (!eventStartsAt) {
    return { isOutside: false };
  }

  const itemStart = new Date(startsAt).getTime();
  const evtStart = new Date(eventStartsAt).getTime();
  const itemEnd = endsAt ? new Date(endsAt).getTime() : itemStart;
  const evtEnd = eventEndsAt ? new Date(eventEndsAt).getTime() : null;

  if (itemStart < evtStart) {
    return {
      isOutside: true,
      warning: "Notice: This schedule item starts before the event's official start date/time.",
    };
  }

  if (evtEnd && itemEnd > evtEnd) {
    return {
      isOutside: true,
      warning: "Notice: This schedule item extends past the event's official end date/time.",
    };
  }

  return { isOutside: false };
}

export interface GroupedScheduleDay<T> {
  dateKey: string; // YYYY-MM-DD
  dateLabel: string;
  items: T[];
}

/**
 * Pure function: Groups schedule items by day and sorts by start time.
 */
export function groupScheduleItemsByDay<
  T extends { startsAt: Date | string; sortOrder?: number }
>(items: T[]): GroupedScheduleDay<T>[] {
  if (!items || items.length === 0) {
    return [];
  }

  // Sort items by startsAt ascending, then sortOrder
  const sorted = [...items].sort((a, b) => {
    const timeDiff =
      new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });

  const groupsMap = new Map<string, T[]>();

  for (const item of sorted) {
    const d = new Date(item.startsAt);
    // Use ISO YYYY-MM-DD string for stable day grouping
    const dateKey = d.toISOString().slice(0, 10);
    const existing = groupsMap.get(dateKey) || [];
    existing.push(item);
    groupsMap.set(dateKey, existing);
  }

  const result: GroupedScheduleDay<T>[] = [];

  for (const [dateKey, dayItems] of groupsMap.entries()) {
    // Generate a readable date label from the first item
    const sampleDate = new Date(dayItems[0].startsAt);
    const dateLabel = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(sampleDate);

    result.push({
      dateKey,
      dateLabel,
      items: dayItems,
    });
  }

  return result;
}
