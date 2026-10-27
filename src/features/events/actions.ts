"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, requireEventOwner, requireEventMember, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { storage } from "@/lib/storage";
import {
  eventFormSchema,
  customCategorySchema,
  validateEventForPublishing,
  UpdateEventCustomizationSchema,
  type EventFormInput,
  type UpdateEventCustomizationInput,
} from "./schemas";
import { generatePublicSlug } from "@/features/tickets/validation";
import { isValidHexColor } from "./customization";

export interface ActionResult<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

/**
 * Generates a clean URL slug from a category name.
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Combines date string (YYYY-MM-DD) and time string (HH:mm) into a UTC Date object.
 */
function parseDateTimeToUtc(dateStr?: string, timeStr?: string): Date | null {
  if (!dateStr) return null;
  const time = timeStr && timeStr.trim().length > 0 ? timeStr.trim() : "00:00";
  const isoString = `${dateStr}T${time}:00Z`;
  const date = new Date(isoString);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Fetches all available categories for the current user (all system categories + user's custom categories).
 */
export async function getCategoriesAction(): Promise<
  Array<{ id: string; name: string; slug: string; isSystem: boolean }>
> {
  const sessionUser = await requireUser();

  const categories = await prisma.eventCategory.findMany({
    where: {
      isHidden: false,
      OR: [{ isSystem: true }, { createdById: sessionUser.id }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });

  return categories;
}

/**
 * Creates a custom category visible only to its creator.
 */
export async function createCustomCategoryAction(name: string): Promise<ActionResult<{ id: string; name: string }>> {
  const user = await requireUser();

  const parsed = customCategorySchema.safeParse({ name });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid category name.",
    };
  }

  const trimmedName = parsed.data.name;
  const baseSlug = slugify(trimmedName);

  // Check if category with same name or slug already exists for this user or system
  const existing = await prisma.eventCategory.findFirst({
    where: {
      OR: [
        { isSystem: true, name: { equals: trimmedName, mode: "insensitive" } },
        { createdById: user.id, name: { equals: trimmedName, mode: "insensitive" } },
      ],
    },
  });

  if (existing) {
    return {
      success: false,
      error: "You or the platform already have a category with this name.",
      data: { id: existing.id, name: existing.name },
    };
  }

  // Create unique slug if needed
  let finalSlug = baseSlug;
  const slugConflict = await prisma.eventCategory.findUnique({
    where: { slug: finalSlug },
  });
  if (slugConflict) {
    finalSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
  }

  const newCategory = await prisma.eventCategory.create({
    data: {
      name: trimmedName,
      slug: finalSlug,
      isSystem: false,
      createdById: user.id,
    },
  });

  revalidatePath("/dashboard/events/new");

  return {
    success: true,
    message: "Custom category created!",
    data: { id: newCategory.id, name: newCategory.name },
  };
}

/**
 * Saves an event as a DRAFT. Only name is required.
 */
export async function saveEventDraftAction(input: EventFormInput): Promise<ActionResult<{ eventId: string }>> {
  const user = await requireUser();

  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid event input.",
    };
  }

  const data = parsed.data;

  // Resolve Category
  let categoryId = data.categoryId;
  if (!categoryId && data.newCategoryName && data.newCategoryName.trim().length >= 2) {
    const customCatRes = await createCustomCategoryAction(data.newCategoryName);
    if (customCatRes.success && customCatRes.data?.id) {
      categoryId = customCatRes.data.id;
    }
  }

  if (!categoryId) {
    // Fallback to first system category for draft if none provided
    const defaultCat = await prisma.eventCategory.findFirst({
      where: { isSystem: true },
      orderBy: { name: "asc" },
    });
    if (defaultCat) {
      categoryId = defaultCat.id;
    } else {
      return {
        success: false,
        error: "Please select an event category.",
      };
    }
  }

  const startsAt = parseDateTimeToUtc(data.startDate, data.startTime);
  const endsAt = parseDateTimeToUtc(data.endDate, data.endTime);
  const totalBudgetPaise =
    data.totalBudgetRupees != null && !isNaN(data.totalBudgetRupees)
      ? Math.round(data.totalBudgetRupees * 100)
      : null;

  // If editing an existing event
  if (data.id) {
    const existing = await requireEventOwner(data.id, user.id);

    if (!can(user, "event:update", existing)) {
      return {
        success: false,
        error: "You do not have permission to update this event.",
      };
    }

    if (existing.suspendedAt) {
      return {
        success: false,
        error: "This event was suspended by platform administrators. Settings cannot be modified.",
      };
    }

    const updated = await prisma.event.update({
      where: { id: data.id },
      data: {
        name: data.name,
        description: data.description || null,
        categoryId,
        mode: data.mode,
        startsAt,
        endsAt,
        venueName: data.venueName || null,
        address: data.address || null,
        meetingUrl: data.meetingUrl || null,
        bannerUrl: data.bannerUrl || null,
        expectedAttendees: data.expectedAttendees || null,
        maxCapacity: data.maxCapacity || null,
        visibility: data.visibility,
        ageGroup: data.ageGroup || null,
        requirementsText: data.requirementsText || null,
        totalBudgetPaise,
        paymentType: data.paymentType,
      },
    });

    revalidatePath("/dashboard/events");
    revalidatePath(`/dashboard/events/${updated.id}`);

    return {
      success: true,
      message: "Event draft updated successfully.",
      data: { eventId: updated.id },
    };
  }

  // Creating a new event draft
  const newEvent = await prisma.$transaction(async (tx) => {
    const created = await tx.event.create({
      data: {
        name: data.name,
        description: data.description || null,
        categoryId,
        ownerId: user.id,
        status: "DRAFT",
        mode: data.mode,
        startsAt,
        endsAt,
        venueName: data.venueName || null,
        address: data.address || null,
        meetingUrl: data.meetingUrl || null,
        bannerUrl: data.bannerUrl || null,
        expectedAttendees: data.expectedAttendees || null,
        maxCapacity: data.maxCapacity || null,
        visibility: data.visibility,
        ageGroup: data.ageGroup || null,
        requirementsText: data.requirementsText || null,
        totalBudgetPaise,
        paymentType: data.paymentType,
      },
    });

    // Automatically add the creator as OWNER in EventMember
    await tx.eventMember.create({
      data: {
        eventId: created.id,
        userId: user.id,
        role: "OWNER",
      },
    });

    return created;
  });

  if (data.templateSlug) {
    const { applyTemplatePlanAction } = await import("@/features/templates/actions");
    await applyTemplatePlanAction({
      eventId: newEvent.id,
      templateSlug: data.templateSlug,
    });
  }

  revalidatePath("/dashboard/events");

  return {
    success: true,
    message: "Event draft created successfully.",
    data: { eventId: newEvent.id },
  };
}

/**
 * Validates and PUBLISHES an event.
 * Enforces mandatory fields: name, category, start date/time, and venue/meeting link.
 */
export async function publishEventAction(input: EventFormInput): Promise<ActionResult<{ eventId: string }>> {
  const user = await requireUser();

  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid event input.",
    };
  }

  const data = parsed.data;

  // Resolve Category
  let categoryId = data.categoryId;
  if (!categoryId && data.newCategoryName && data.newCategoryName.trim().length >= 2) {
    const customCatRes = await createCustomCategoryAction(data.newCategoryName);
    if (customCatRes.success && customCatRes.data?.id) {
      categoryId = customCatRes.data.id;
    }
  }

  const inputForValidation: EventFormInput = {
    ...data,
    categoryId,
  };

  // Validate publishing requirements
  const validation = validateEventForPublishing(inputForValidation);
  if (!validation.isValid) {
    return {
      success: false,
      error: validation.errors.join(" "),
    };
  }

  const startsAt = parseDateTimeToUtc(data.startDate, data.startTime);
  const endsAt = parseDateTimeToUtc(data.endDate, data.endTime);
  const totalBudgetPaise =
    data.totalBudgetRupees != null && !isNaN(data.totalBudgetRupees)
      ? Math.round(data.totalBudgetRupees * 100)
      : null;

  let eventId = data.id;
  let publicSlug: string;

  if (eventId) {
    const existing = await requireEventOwner(eventId, user.id);

    if (!can(user, "event:publish", existing)) {
      return {
        success: false,
        error: "You do not have permission to publish this event.",
      };
    }

    if (existing.suspendedAt) {
      return {
        success: false,
        error: "This event was suspended by platform administrators and cannot be published.",
      };
    }

    // Slug is generated on first publish and never changes afterwards
    publicSlug = existing.publicSlug || generatePublicSlug(data.name);

    await prisma.event.update({
      where: { id: eventId },
      data: {
        name: data.name,
        description: data.description || null,
        categoryId: categoryId!,
        status: "PUBLISHED",
        mode: data.mode,
        startsAt,
        endsAt,
        venueName: data.venueName || null,
        address: data.address || null,
        meetingUrl: data.meetingUrl || null,
        bannerUrl: data.bannerUrl || null,
        expectedAttendees: data.expectedAttendees || null,
        maxCapacity: data.maxCapacity || null,
        visibility: data.visibility,
        ageGroup: data.ageGroup || null,
        requirementsText: data.requirementsText || null,
        totalBudgetPaise,
        paymentType: data.paymentType,
        publicSlug,
      },
    });
  } else {
    publicSlug = generatePublicSlug(data.name);

    const created = await prisma.$transaction(async (tx) => {
      const ev = await tx.event.create({
        data: {
          name: data.name,
          description: data.description || null,
          categoryId: categoryId!,
          ownerId: user.id,
          status: "PUBLISHED",
          mode: data.mode,
          startsAt,
          endsAt,
          venueName: data.venueName || null,
          address: data.address || null,
          meetingUrl: data.meetingUrl || null,
          bannerUrl: data.bannerUrl || null,
          expectedAttendees: data.expectedAttendees || null,
          maxCapacity: data.maxCapacity || null,
          visibility: data.visibility,
          ageGroup: data.ageGroup || null,
          requirementsText: data.requirementsText || null,
          totalBudgetPaise,
          paymentType: data.paymentType,
          publicSlug,
        },
      });

      await tx.eventMember.create({
        data: {
          eventId: ev.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      return ev;
    });

    eventId = created.id;
  }

  // Write audit log entry (Phase 6A: includes slug, never buyer PII)
  await logAuditEvent({
    userId: user.id,
    action: "EVENT_PUBLISHED",
    entityType: "EVENT",
    entityId: eventId,
    metadata: {
      name: data.name,
      startsAt: startsAt?.toISOString(),
      mode: data.mode,
      publicSlug,
    },
  });

  revalidatePath("/dashboard/events");
  revalidatePath(`/dashboard/events/${eventId}`);

  return {
    success: true,
    message: "Event published successfully!",
    data: { eventId },
  };
}

/**
 * Cancels a published event.
 */
export async function cancelEventAction(eventId: string): Promise<ActionResult> {
  const user = await requireUser();
  const event = await requireEventOwner(eventId, user.id);

  if (!can(user, "event:cancel", event)) {
    return {
      success: false,
      error: "Only published events can be cancelled.",
    };
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { status: "CANCELLED" },
  });

  await logAuditEvent({
    userId: user.id,
    action: "EVENT_CANCELLED",
    entityType: "EVENT",
    entityId: event.id,
    metadata: {
      name: event.name,
      previousStatus: event.status,
    },
  });

  revalidatePath("/dashboard/events");
  revalidatePath(`/dashboard/events/${eventId}`);

  return {
    success: true,
    message: "Event has been cancelled.",
  };
}

/**
 * Deletes a DRAFT event with confirmation.
 * Soft rule: only DRAFT events can be deleted; published events must be cancelled instead.
 */
export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const user = await requireUser();
  const event = await requireEventOwner(eventId, user.id);

  if (!can(user, "event:delete", event)) {
    return {
      success: false,
      error: "Only draft events can be deleted. Published events can be cancelled instead.",
    };
  }

  // Clean up any files stored on disk for this event's documents
  const eventDocs = await prisma.document.findMany({
    where: { eventId },
    select: { storageKey: true },
  });

  for (const doc of eventDocs) {
    try {
      await storage.delete(doc.storageKey);
    } catch {
      // Continue safely if already missing
    }
  }

  await prisma.event.delete({
    where: { id: eventId },
  });

  await logAuditEvent({
    userId: user.id,
    action: "EVENT_DELETED",
    entityType: "EVENT",
    entityId: eventId,
    metadata: {
      name: event.name,
      wasStatus: event.status,
    },
  });

  revalidatePath("/dashboard/events");

  return {
    success: true,
    message: "Draft event deleted successfully.",
  };
}

/**
 * Updates event visual customization (accentColor, themeMode, tagline, bannerUrl).
 * Accessible strictly to OWNER and MANAGER roles.
 * Generates an AuditLog entry listing modified field names only (never raw user content).
 */
export async function updateEventCustomizationAction(
  input: UpdateEventCustomizationInput
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = UpdateEventCustomizationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid customization parameters",
    };
  }

  const { event } = await requireEventMember(parsed.data.eventId, user.id);

  if (!can(user, "event:customize", event)) {
    return {
      success: false,
      error: "Unauthorized: only OWNER and MANAGER can customize event appearance.",
    };
  }

  // Strict hex format validation
  const cleanAccent = parsed.data.accentColor?.trim() || null;
  if (cleanAccent && !isValidHexColor(cleanAccent)) {
    return {
      success: false,
      error: "Accent color must be a valid 6-digit hex code in #RRGGBB format.",
    };
  }

  const updated = await prisma.event.update({
    where: { id: event.id },
    data: {
      accentColor: cleanAccent ? cleanAccent.toUpperCase() : null,
      themeMode: parsed.data.themeMode,
      tagline: parsed.data.tagline?.trim() || null,
      bannerUrl: parsed.data.bannerUrl?.trim() || null,
    },
  });

  // Track modified field names only per audit requirements
  const modifiedFields: string[] = [];
  if (event.accentColor !== updated.accentColor) modifiedFields.push("accentColor");
  if (event.themeMode !== updated.themeMode) modifiedFields.push("themeMode");
  if (event.tagline !== updated.tagline) modifiedFields.push("tagline");
  if (event.bannerUrl !== updated.bannerUrl) modifiedFields.push("bannerUrl");

  if (modifiedFields.length > 0) {
    await logAuditEvent({
      userId: user.id,
      action: "EVENT_CUSTOMIZATION_UPDATED",
      entityType: "EVENT",
      entityId: event.id,
      metadata: { modifiedFields },
    });
  }

  revalidatePath(`/dashboard/events/${event.id}`);
  revalidatePath(`/dashboard/events/${event.id}/settings`);
  if (event.publicSlug) {
    revalidatePath(`/e/${event.publicSlug}`);
  }

  return {
    success: true,
    message: "Event customization saved successfully.",
    data: updated,
  };
}

/**
 * Resets event visual customization to default settings.
 * Accessible strictly to OWNER and MANAGER roles.
 */
export async function resetEventCustomizationAction(
  eventId: string
): Promise<ActionResult> {
  const user = await requireUser();
  const { event } = await requireEventMember(eventId, user.id);

  if (!can(user, "event:customize", event)) {
    return {
      success: false,
      error: "Unauthorized: only OWNER and MANAGER can reset event customization.",
    };
  }

  await prisma.event.update({
    where: { id: event.id },
    data: {
      accentColor: null,
      themeMode: "SYSTEM",
      tagline: null,
    },
  });

  await logAuditEvent({
    userId: user.id,
    action: "EVENT_CUSTOMIZATION_RESET",
    entityType: "EVENT",
    entityId: event.id,
    metadata: { resetFields: ["accentColor", "themeMode", "tagline"] },
  });

  revalidatePath(`/dashboard/events/${event.id}`);
  revalidatePath(`/dashboard/events/${event.id}/settings`);
  if (event.publicSlug) {
    revalidatePath(`/e/${event.publicSlug}`);
  }

  return {
    success: true,
    message: "Customization reset to platform defaults.",
  };
}
