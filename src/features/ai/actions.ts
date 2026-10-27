"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { Prisma, TaskPriority, BudgetCategory, VendorServiceType, AIRecommendationItemKind } from "@prisma/client";
import { requireUser, can } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { generatePublicId } from "@/features/forms/schemas";
import { FORM_TEMPLATES } from "@/features/forms/templates";
import { buildAIPlanContext } from "./context";
import { parseAndValidateAIPlanResponse } from "./schemas";
import { getAIProvider } from "./provider";
import { buildPlanSystemPrompt, buildPlanUserPrompt, PLAN_PROMPT_VERSION } from "./prompts/plan-v1";
import { checkAIUserRateLimit, checkAIEventRateLimit } from "./rate-limit";
import { findTaskDuplicate, isVendorDuplicate, isFormTemplateDuplicate } from "./duplicates";
import { calculateTaskDeadline, calculateBudgetPaiseAllocation } from "./math";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Generate Plan Action
// ─────────────────────────────────────────────────────────────────────────────

export async function generateAIPlanAction(input: {
  eventId: string;
  description: string;
}) {
  try {
    const user = await requireUser();

    if (!input.eventId || typeof input.eventId !== "string") {
      return { success: false, error: "Event ID is required." };
    }

    const trimmedDesc = (input.description || "").trim();
    if (trimmedDesc.length < 20) {
      return {
        success: false,
        error: "Please provide at least 20 characters describing your event to generate a tailored plan.",
      };
    }

    // Load event with existing elements
    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        members: true,
        category: { select: { name: true } },
        tasks: { select: { title: true } },
        vendors: { select: { serviceType: true } },
        forms: { select: { title: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found." };
    }

    if (!can(user, "ai.use", event)) {
      return {
        success: false,
        error: "Forbidden: Only event OWNER and MANAGER can use AI planning.",
      };
    }

    // Rate limits
    const userLimit = checkAIUserRateLimit(user.id);
    if (!userLimit.success) {
      return { success: false, error: userLimit.error };
    }

    const eventLimit = checkAIEventRateLimit(event.id);
    if (!eventLimit.success) {
      return { success: false, error: eventLimit.error };
    }

    // Build strictly allowlisted non-personal context
    const { promptDataString, inputHash } = buildAIPlanContext({
      name: event.name,
      categoryName: event.category?.name,
      mode: event.mode,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      expectedAttendees: event.expectedAttendees,
      maxCapacity: event.maxCapacity,
      totalBudgetPaise: event.totalBudgetPaise,
      requirementsText: trimmedDesc,
      description: event.description,
      existingTasks: event.tasks,
      existingVendors: event.vendors,
      existingForms: event.forms,
    });

    const provider = getAIProvider();
    const systemPrompt = buildPlanSystemPrompt();
    const userPrompt = buildPlanUserPrompt(promptDataString);

    let rawOutput: string;
    try {
      const res = await provider.generateStructured({
        system: systemPrompt,
        user: userPrompt,
        schemaName: "AIPlanOutput",
      });
      rawOutput = res.rawText;
    } catch {
      return {
        success: false,
        error: "Unable to communicate with the AI provider. Please try again later.",
      };
    }

    let parsed = parseAndValidateAIPlanResponse(rawOutput);

    // One automatic retry if output was unparseable JSON
    if (!parsed.success && parsed.error === "INVALID_JSON") {
      try {
        const retryRes = await provider.generateStructured({
          system: systemPrompt,
          user: userPrompt,
          schemaName: "AIPlanOutput",
        });
        parsed = parseAndValidateAIPlanResponse(retryRes.rawText);
      } catch {
        // Fall through to error
      }
    }

    if (!parsed.success || !parsed.data) {
      return {
        success: false,
        error: "The AI provider returned an unexpected format. Please try again.",
      };
    }

    const plan = parsed.data;

    // Persist recommendation & individual items in a single transaction
    const recommendation = await prisma.$transaction(async (tx) => {
      const rec = await tx.aIRecommendation.create({
        data: {
          eventId: event.id,
          createdById: user.id,
          type: "PLAN",
          promptVersion: PLAN_PROMPT_VERSION,
          provider: provider.name,
          model: provider.model,
          inputHash,
          result: plan as unknown as Prisma.InputJsonValue,
          status: "ACTIVE",
        },
      });

      // Prepare items for batch creation
      const itemsData: Prisma.AIRecommendationItemCreateManyInput[] = [];

      for (const t of plan.tasks) {
        itemsData.push({
          recommendationId: rec.id,
          kind: "TASK",
          payload: t as unknown as Prisma.InputJsonValue,
          status: "SUGGESTED",
        });
      }

      for (const v of plan.vendors) {
        itemsData.push({
          recommendationId: rec.id,
          kind: "VENDOR",
          payload: v as unknown as Prisma.InputJsonValue,
          status: "SUGGESTED",
        });
      }

      for (const b of plan.budget) {
        itemsData.push({
          recommendationId: rec.id,
          kind: "BUDGET",
          payload: b as unknown as Prisma.InputJsonValue,
          status: "SUGGESTED",
        });
      }

      for (const f of plan.forms) {
        itemsData.push({
          recommendationId: rec.id,
          kind: "FORM",
          payload: f as unknown as Prisma.InputJsonValue,
          status: "SUGGESTED",
        });
      }

      if (itemsData.length > 0) {
        await tx.aIRecommendationItem.createMany({
          data: itemsData,
        });
      }

      return rec;
    });

    // Audit log (strict privacy: counts and provider name ONLY, zero prompts/texts)
    await logAuditEvent({
      userId: user.id,
      action: "ai:plan_generated",
      entityType: "EVENT",
      entityId: event.id,
      metadata: {
        provider: provider.name,
        tasksCount: plan.tasks.length,
        vendorsCount: plan.vendors.length,
        budgetCount: plan.budget.length,
        formsCount: plan.forms.length,
      },
    });

    revalidatePath(`/dashboard/events/${event.id}/ai`);
    return {
      success: true,
      recommendationId: recommendation.id,
      isLocalProvider: provider.isLocal,
    };
  } catch (error) {
    logger.error("[generateAIPlanAction] Unexpected error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      success: false,
      error: "An unexpected error occurred while generating the event plan.",
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Fetch Recommendation with Items & Duplicate Flags
// ─────────────────────────────────────────────────────────────────────────────

export interface RecommendationItemDTO {
  id: string;
  kind: AIRecommendationItemKind;
  payload: Record<string, unknown>;
  status: "SUGGESTED" | "ACCEPTED" | "REJECTED";
  decidedAt: string | null;
  createdEntityId: string | null;
  isDuplicate: boolean;
  duplicateReason?: string;
  deadlineInPast?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

export async function getAIRecommendationAction(recommendationId: string) {
  try {
    const user = await requireUser();

    const rec = await prisma.aIRecommendation.findUnique({
      where: { id: recommendationId },
      include: {
        items: {
          orderBy: { id: "asc" },
        },
        event: {
          include: {
            members: true,
            tasks: { select: { title: true } },
            vendors: { select: { serviceType: true } },
            forms: { select: { title: true } },
            budgetPlans: { select: { category: true, plannedPaise: true } },
          },
        },
      },
    });

    if (!rec) {
      return { success: false, error: "Recommendation not found." };
    }

    if (!can(user, "ai.use", rec.event) && !can(user, "readiness.use", rec.event) && !can(user, "template.apply", rec.event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const existingTaskTitles = rec.event.tasks.map((t) => t.title);
    const existingVendorTypes = rec.event.vendors.map((v) => v.serviceType);
    const existingFormTitles = rec.event.forms.map((f) => f.title);
    const existingBudgetMap = new Map(
      rec.event.budgetPlans.map((bp) => [bp.category, bp.plannedPaise])
    );

    const items: RecommendationItemDTO[] = rec.items.map((item) => {
      const payload = (item.payload || {}) as Record<string, unknown>;
      let isDuplicate = Boolean(payload.isDuplicate);
      let duplicateReason: string | undefined = payload.duplicateReason ? String(payload.duplicateReason) : undefined;
      let deadlineInPast: boolean | undefined = Boolean(payload.deadlineInPast);

      if (item.kind === "TASK") {
        const title = String(payload.title || "");
        const matched = findTaskDuplicate(title, existingTaskTitles);
        if (matched) {
          isDuplicate = true;
          duplicateReason = `Similar to existing task: "${matched}"`;
        }

        const days = Number(payload.daysBeforeEvent) || 0;
        const deadlineRes = calculateTaskDeadline(rec.event.startsAt, days);
        if (deadlineRes.isPast) {
          deadlineInPast = true;
        }
      } else if (item.kind === "VENDOR") {
        const sType = String(payload.serviceType || "");
        if (isVendorDuplicate(sType, existingVendorTypes)) {
          isDuplicate = true;
          duplicateReason = `A vendor with service type "${sType}" already exists.`;
        }
      } else if (item.kind === "BUDGET") {
        const cat = payload.category as BudgetCategory;
        const existingPlanned = existingBudgetMap.get(cat);
        if (typeof existingPlanned === "number" && existingPlanned > 0) {
          isDuplicate = true;
          duplicateReason = `A planned budget already exists for ${cat} (₹${Math.round(existingPlanned / 100).toLocaleString("en-IN")}).`;
        }
      } else if (item.kind === "FORM") {
        const templateId = String(payload.templateId || "");
        if (isFormTemplateDuplicate(templateId, existingFormTitles)) {
          isDuplicate = true;
          duplicateReason = `A form derived from this template may already exist.`;
        }
      } else if (item.kind === "SCHEDULE") {
        // Schedule item payload has title, description, startOffsetMinutes, durationMinutes
        if (!duplicateReason && payload.duplicateReason) {
          duplicateReason = String(payload.duplicateReason);
        }
      }

      return {
        id: item.id,
        kind: item.kind,
        payload,
        status: item.status,
        decidedAt: item.decidedAt ? item.decidedAt.toISOString() : null,
        createdEntityId: item.createdEntityId,
        isDuplicate,
        duplicateReason,
        deadlineInPast,
        disabled: Boolean(payload.disabled),
        disabledReason: payload.disabledReason ? String(payload.disabledReason) : undefined,
      };
    });

    return {
      success: true,
      recommendation: {
        id: rec.id,
        eventId: rec.eventId,
        type: rec.type,
        summary: ((rec.result as Record<string, unknown>)?.summary as string) ||
          ((rec.result as Record<string, unknown>)?.templateName as string ? `Plan suggestions derived from the ${(rec.result as Record<string, unknown>).templateName} template.` : ""),
        provider: rec.provider,
        model: rec.model,
        status: rec.status,
        createdAt: rec.createdAt.toISOString(),
        totalBudgetPaise: rec.event.totalBudgetPaise,
        startsAt: rec.event.startsAt ? rec.event.startsAt.toISOString() : null,
        items,
      },
    };
  } catch (error) {
    logger.error("[getAIRecommendationAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to load recommendation." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Accept Item Action
// ─────────────────────────────────────────────────────────────────────────────

export async function acceptRecommendationItemAction(
  input: {
    itemId: string;
    editedTitle?: string;
    editedPriority?: TaskPriority;
    overwriteBudgetConfirm?: boolean;
  },
  overrideUser?: { id: string }
) {
  try {
    const user = overrideUser ?? (await requireUser());

    const item = await prisma.aIRecommendationItem.findUnique({
      where: { id: input.itemId },
      include: {
        recommendation: {
          include: {
            event: {
              include: { members: true },
            },
          },
        },
      },
    });

    if (!item) {
      return { success: false, error: "Recommendation item not found." };
    }

    const event = item.recommendation.event;
    if (
      !can(user, "ai.use", event) &&
      !can(user, "readiness.use", event) &&
      !can(user, "template.apply", event)
    ) {
      return { success: false, error: "Forbidden: Only OWNER and MANAGER can accept suggestions." };
    }

    if (item.status !== "SUGGESTED") {
      return { success: false, error: "This item has already been decided." };
    }

    // Execute entity creation and item state update inside a database transaction
    const result = await prisma.$transaction(async (tx) => {
      // Acquire exclusive row lock to serialize concurrent accept calls
      const lockedRows: Array<{ id: string; status: string }> = await tx.$queryRaw`
        SELECT id, status::text FROM ai_recommendation_items
        WHERE id = ${item.id}
        FOR UPDATE
      `;

      if (!lockedRows || lockedRows.length === 0 || lockedRows[0].status !== "SUGGESTED") {
        throw new Error("ALREADY_DECIDED");
      }

      const currentItem = await tx.aIRecommendationItem.findUnique({
        where: { id: item.id },
      });

      if (!currentItem) {
        throw new Error("ALREADY_DECIDED");
      }

      const payload = currentItem.payload as Record<string, unknown>;
      let createdEntityId: string | null = null;

      if (currentItem.kind === "TASK") {
        const finalTitle = (input.editedTitle || (payload.title as string)).slice(0, 120).trim();
        const finalPriority = input.editedPriority || (payload.priority as TaskPriority) || "MEDIUM";
        const finalDesc = payload.description ? String(payload.description).slice(0, 300) : null;

        let taskDeadline: Date | null = null;
        if (payload.deadline && typeof payload.deadline === "string") {
          taskDeadline = new Date(payload.deadline);
          if (isNaN(taskDeadline.getTime()) || taskDeadline < new Date()) {
            taskDeadline = null;
          }
        } else {
          const days = Number(payload.daysBeforeEvent) || 0;
          taskDeadline = calculateTaskDeadline(event.startsAt, days).deadline;
        }

        const createdTask = await tx.task.create({
          data: {
            eventId: event.id,
            title: finalTitle,
            description: finalDesc,
            priority: finalPriority,
            status: "TODO",
            deadline: taskDeadline,
            createdById: user.id,
          },
        });
        createdEntityId = createdTask.id;
      } else if (currentItem.kind === "VENDOR") {
        const sType = payload.serviceType as VendorServiceType;
        const vendorName = `To be decided: ${sType}`;

        const createdVendor = await tx.vendor.create({
          data: {
            eventId: event.id,
            name: vendorName,
            serviceType: sType,
            costPaise: 0,
            paidPaise: 0,
            status: "POTENTIAL",
            createdById: user.id,
          },
        });
        createdEntityId = createdVendor.id;
      } else if (currentItem.kind === "BUDGET") {
        if (!event.totalBudgetPaise || event.totalBudgetPaise <= 0) {
          throw new Error("NO_TOTAL_BUDGET");
        }

        const category = payload.category as BudgetCategory;
        const percent = Number(payload.percent) || 0;
        const plannedPaise = calculateBudgetPaiseAllocation(event.totalBudgetPaise, percent);

        const existingPlan = await tx.budgetPlan.findUnique({
          where: {
            eventId_category: {
              eventId: event.id,
              category,
            },
          },
        });

        if (existingPlan && existingPlan.plannedPaise > 0 && !input.overwriteBudgetConfirm) {
          throw new Error("CONFIRM_OVERWRITE");
        }

        if (existingPlan) {
          const updatedPlan = await tx.budgetPlan.update({
            where: { id: existingPlan.id },
            data: { plannedPaise },
          });
          createdEntityId = updatedPlan.id;
        } else {
          const createdPlan = await tx.budgetPlan.create({
            data: {
              eventId: event.id,
              category,
              plannedPaise,
            },
          });
          createdEntityId = createdPlan.id;
        }
      } else if (currentItem.kind === "FORM") {
        const templateId = String(payload.templateId || "basic_registration");
        const template = FORM_TEMPLATES[templateId] || FORM_TEMPLATES["basic_registration"];
        const publicId = generatePublicId();

        const createdForm = await tx.form.create({
          data: {
            eventId: event.id,
            title: template.title,
            description: template.description,
            confirmationMessage: template.confirmationMessage,
            status: "DRAFT",
            publicId,
            createdById: user.id,
          },
        });

        if (template.fields && template.fields.length > 0) {
          await tx.formField.createMany({
            data: template.fields.map((f, index) => ({
              formId: createdForm.id,
              label: f.label,
              type: f.type,
              required: f.required,
              helpText: f.helpText || null,
              placeholder: f.placeholder || null,
              options: f.options ? (f.options as Prisma.InputJsonValue) : Prisma.JsonNull,
              sortOrder: index,
            })),
          });
        }
        createdEntityId = createdForm.id;
      } else if (currentItem.kind === "SCHEDULE") {
        const finalTitle = (input.editedTitle || (payload.title as string) || "Schedule Item").slice(0, 120).trim();
        const finalDesc = payload.description ? String(payload.description).slice(0, 500) : null;
        let startsAt = event.startsAt ? new Date(event.startsAt) : new Date();
        const offsetMinutes = Number(payload.startOffsetMinutes) || 0;
        startsAt = new Date(startsAt.getTime() + offsetMinutes * 60 * 1000);
        const durationMinutes = Number(payload.durationMinutes) || 60;
        const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);

        const createdSchedule = await tx.scheduleItem.create({
          data: {
            eventId: event.id,
            title: finalTitle,
            description: finalDesc,
            startsAt,
            endsAt,
            createdById: user.id,
          },
        });
        createdEntityId = createdSchedule.id;
      }

      const updated = await tx.aIRecommendationItem.update({
        where: { id: currentItem.id },
        data: {
          status: "ACCEPTED",
          decidedById: user.id,
          decidedAt: new Date(),
          createdEntityId,
        },
      });

      return { updated, createdEntityId };
    });

    if (item.recommendation.type === "CHECK") {
      const recResult = (item.recommendation.result || {}) as Record<string, unknown>;
      const checkId = recResult.checkId ? String(recResult.checkId) : "unknown";
      await logAuditEvent({
        userId: user.id,
        action: "readiness:fix_applied",
        entityType: "EVENT",
        entityId: event.id,
        metadata: {
          checkId,
          kind: item.kind,
          count: 1,
        },
      });
    } else if (item.recommendation.type === "TEMPLATE") {
      await logAuditEvent({
        userId: user.id,
        action: "template:item_accepted",
        entityType: "EVENT",
        entityId: event.id,
        metadata: {
          itemId: item.id,
          kind: item.kind,
        },
      });
    }

    try {
      revalidatePath(`/dashboard/events/${event.id}/ai`);
      revalidatePath(`/dashboard/events/${event.id}/readiness`);
      revalidatePath(`/dashboard/events/${event.id}`);
    } catch {
      // In tests or non-request context, revalidatePath is ignored
    }
    return { success: true, item: result.updated, createdEntityId: result.createdEntityId };
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "ALREADY_DECIDED") {
        return { success: false, error: "This item has already been decided." };
      }
      if (error.message === "NO_TOTAL_BUDGET") {
        return {
          success: false,
          error: "Event has no total budget configured. Set total budget in event settings first.",
        };
      }
      if (error.message === "CONFIRM_OVERWRITE") {
        return {
          success: false,
          requiresConfirmation: true,
          message: "A budget allocation already exists for this category. Overwrite existing plan?",
        };
      }
    }
    logger.error("[acceptRecommendationItemAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to accept item." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Reject Item Action
// ─────────────────────────────────────────────────────────────────────────────

export async function rejectRecommendationItemAction(itemId: string) {
  try {
    const user = await requireUser();

    const item = await prisma.aIRecommendationItem.findUnique({
      where: { id: itemId },
      include: {
        recommendation: {
          include: {
            event: { include: { members: true } },
          },
        },
      },
    });

    if (!item) {
      return { success: false, error: "Item not found." };
    }

    if (
      !can(user, "ai.use", item.recommendation.event) &&
      !can(user, "readiness.use", item.recommendation.event) &&
      !can(user, "template.apply", item.recommendation.event)
    ) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    if (item.status !== "SUGGESTED") {
      return { success: false, error: "Item has already been decided." };
    }

    const updated = await prisma.aIRecommendationItem.update({
      where: { id: itemId },
      data: {
        status: "REJECTED",
        decidedById: user.id,
        decidedAt: new Date(),
      },
    });

    revalidatePath(`/dashboard/events/${item.recommendation.eventId}/ai`);
    revalidatePath(`/dashboard/events/${item.recommendation.eventId}/readiness`);
    return { success: true, item: updated };
  } catch (error) {
    logger.error("[rejectRecommendationItemAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to reject item." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Bulk Accept Items Action
// ─────────────────────────────────────────────────────────────────────────────

export async function bulkAcceptRecommendationItemsAction(input: {
  recommendationId: string;
  kind: AIRecommendationItemKind;
  overwriteBudgetConfirm?: boolean;
}) {
  try {
    const user = await requireUser();

    const rec = await prisma.aIRecommendation.findUnique({
      where: { id: input.recommendationId },
      include: {
        event: { include: { members: true } },
        items: {
          where: { kind: input.kind, status: "SUGGESTED" },
        },
      },
    });

    if (!rec) {
      return { success: false, error: "Recommendation not found." };
    }

    if (
      !can(user, "ai.use", rec.event) &&
      !can(user, "readiness.use", rec.event) &&
      !can(user, "template.apply", rec.event)
    ) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    let acceptedCount = 0;
    for (const item of rec.items) {
      const res = await acceptRecommendationItemAction({
        itemId: item.id,
        overwriteBudgetConfirm: input.overwriteBudgetConfirm,
      });
      if (res.success) {
        acceptedCount++;
      }
    }

    // Log bulk acceptance in audit log (counts only, no personal details)
    if (acceptedCount > 0) {
      await logAuditEvent({
        userId: user.id,
        action: "ai:items_bulk_accepted",
        entityType: "EVENT",
        entityId: rec.eventId,
        metadata: {
          kind: input.kind,
          count: acceptedCount,
        },
      });
    }

    revalidatePath(`/dashboard/events/${rec.eventId}/ai`);
    revalidatePath(`/dashboard/events/${rec.eventId}/readiness`);
    return { success: true, acceptedCount };
  } catch (error) {
    logger.error("[bulkAcceptRecommendationItemsAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to bulk accept items." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Bulk Reject Items Action
// ─────────────────────────────────────────────────────────────────────────────

export async function bulkRejectRecommendationItemsAction(input: {
  recommendationId: string;
  kind: AIRecommendationItemKind;
}) {
  try {
    const user = await requireUser();

    const rec = await prisma.aIRecommendation.findUnique({
      where: { id: input.recommendationId },
      include: {
        event: { include: { members: true } },
      },
    });

    if (!rec) {
      return { success: false, error: "Recommendation not found." };
    }

    if (
      !can(user, "ai.use", rec.event) &&
      !can(user, "readiness.use", rec.event) &&
      !can(user, "template.apply", rec.event)
    ) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const updated = await prisma.aIRecommendationItem.updateMany({
      where: {
        recommendationId: rec.id,
        kind: input.kind,
        status: "SUGGESTED",
      },
      data: {
        status: "REJECTED",
        decidedById: user.id,
        decidedAt: new Date(),
      },
    });

    revalidatePath(`/dashboard/events/${rec.eventId}/ai`);
    return { success: true, count: updated.count };
  } catch (error) {
    logger.error("[bulkRejectRecommendationItemsAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to bulk reject items." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Recommendation History & Archive Actions
// ─────────────────────────────────────────────────────────────────────────────

export async function getRecommendationHistoryAction(eventId: string) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });

    if (!event || !can(user, "ai.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const recommendations = await prisma.aIRecommendation.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { name: true, email: true } },
        _count: {
          select: { items: true },
        },
        items: {
          select: { status: true },
        },
      },
    });

    const history = recommendations.map((r) => {
      let accepted = 0;
      let rejected = 0;
      let suggested = 0;

      for (const item of r.items) {
        if (item.status === "ACCEPTED") accepted++;
        else if (item.status === "REJECTED") rejected++;
        else suggested++;
      }

      return {
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        createdByName: r.createdBy?.name || "Team Member",
        provider: r.provider,
        model: r.model,
        status: r.status,
        totalItems: r._count.items,
        acceptedCount: accepted,
        rejectedCount: rejected,
        pendingCount: suggested,
      };
    });

    return { success: true, history };
  } catch (error) {
    logger.error("[getRecommendationHistoryAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to load history." };
  }
}

export async function archiveRecommendationAction(recommendationId: string) {
  try {
    const user = await requireUser();

    const rec = await prisma.aIRecommendation.findUnique({
      where: { id: recommendationId },
      include: {
        event: { include: { members: true } },
      },
    });

    if (!rec || !can(user, "ai.use", rec.event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    await prisma.aIRecommendation.update({
      where: { id: recommendationId },
      data: { status: "ARCHIVED" },
    });

    revalidatePath(`/dashboard/events/${rec.eventId}/ai`);
    return { success: true };
  } catch (error) {
    logger.error("[archiveRecommendationAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to archive recommendation." };
  }
}
