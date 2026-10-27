"use server";

import crypto from "crypto";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { getTemplateBySlug } from "./registry";
import { AIRecommendationItemKind, TaskPriority, BudgetCategory, VendorServiceType } from "@prisma/client";
import { FORM_TEMPLATES } from "@/features/forms/templates";

export interface ApplyTemplateInput {
  eventId: string;
  templateSlug: string;
}

export interface PreparedTemplateItem {
  kind: AIRecommendationItemKind;
  payload: Record<string, unknown>;
  isDuplicate: boolean;
  duplicateReason?: string;
  deadlineInPast?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

export async function applyTemplatePlanAction(
  input: ApplyTemplateInput,
  overrideUser?: { id: string }
) {
  try {
    const user = overrideUser ?? (await requireUser());

    const template = getTemplateBySlug(input.templateSlug);
    if (!template) {
      return { success: false, error: "Template not found in registry." };
    }

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        members: true,
        tasks: { select: { title: true } },
        vendors: { select: { serviceType: true, name: true } },
        budgetPlans: { select: { category: true, plannedPaise: true } },
        scheduleItems: { select: { title: true } },
        forms: { select: { title: true } },
      },
    });

    if (!event) {
      return { success: false, error: "Event not found." };
    }

    // Role check: Only OWNER and MANAGER can apply a template plan
    if (!can(user, "template.apply", event)) {
      return { success: false, error: "Forbidden: Only OWNER and MANAGER can apply a template plan." };
    }

    const now = new Date();
    const existingTaskTitles = new Set(event.tasks.map((t) => t.title.toLowerCase().trim()));
    const existingVendorTypes = new Set(event.vendors.map((v) => v.serviceType));
    const existingBudgetCategories = new Set(event.budgetPlans.map((b) => b.category));
    const existingScheduleTitles = new Set(event.scheduleItems.map((s) => s.title.toLowerCase().trim()));
    const existingFormTitles = new Set(event.forms.map((f) => f.title.toLowerCase().trim()));

    const preparedItems: PreparedTemplateItem[] = [];

    // 1. Tasks
    for (const task of template.tasks) {
      let deadline: Date | null = null;
      let deadlineInPast = false;

      if (event.startsAt) {
        const msOffset = task.daysBeforeEvent * 24 * 60 * 60 * 1000;
        const targetDate = new Date(event.startsAt.getTime() - msOffset);
        if (targetDate.getTime() < now.getTime()) {
          deadline = null;
          deadlineInPast = true;
        } else {
          deadline = targetDate;
        }
      } else {
        deadlineInPast = true;
      }

      const isDup = existingTaskTitles.has(task.title.toLowerCase().trim());

      preparedItems.push({
        kind: AIRecommendationItemKind.TASK,
        payload: {
          title: task.title,
          description: task.description || "",
          priority: task.priority,
          daysBeforeEvent: task.daysBeforeEvent,
          deadline: deadline ? deadline.toISOString() : null,
          deadlineInPast,
        },
        isDuplicate: isDup,
        duplicateReason: isDup ? `A task titled "${task.title}" already exists.` : undefined,
        deadlineInPast,
      });
    }

    // 2. Vendors
    for (const vType of template.vendorTypes) {
      const isDup = existingVendorTypes.has(vType);
      preparedItems.push({
        kind: AIRecommendationItemKind.VENDOR,
        payload: {
          serviceType: vType,
          name: `To be decided: ${vType}`,
          reason: `Recommended vendor service for ${template.name}`,
        },
        isDuplicate: isDup,
        duplicateReason: isDup ? `A vendor for ${vType} is already in your directory.` : undefined,
      });
    }

    // 3. Budget
    const hasTotalBudget = Boolean(event.totalBudgetPaise && event.totalBudgetPaise > 0);
    for (const bItem of template.budgetSplit) {
      const isDup = existingBudgetCategories.has(bItem.category);
      const allocatedPaise = hasTotalBudget
        ? Math.round(((event.totalBudgetPaise || 0) * bItem.percentage) / 100)
        : 0;

      preparedItems.push({
        kind: AIRecommendationItemKind.BUDGET,
        payload: {
          category: bItem.category,
          percent: bItem.percentage,
          plannedPaise: allocatedPaise,
          reason: `${bItem.percentage}% allocation for ${bItem.category}`,
        },
        isDuplicate: isDup,
        duplicateReason: isDup ? `A budget plan for ${bItem.category} already exists.` : undefined,
        disabled: !hasTotalBudget,
        disabledReason: !hasTotalBudget
          ? "Set a total budget in event settings to calculate item amounts."
          : undefined,
      });
    }

    // 4. Schedule skeleton
    for (const sItem of template.scheduleSkeleton) {
      const isDup = existingScheduleTitles.has(sItem.title.toLowerCase().trim());
      preparedItems.push({
        kind: AIRecommendationItemKind.SCHEDULE,
        payload: {
          title: sItem.title,
          description: sItem.description || "",
          startOffsetMinutes: sItem.startOffsetMinutes,
          durationMinutes: sItem.durationMinutes,
        },
        isDuplicate: isDup,
        duplicateReason: isDup ? `A schedule item titled "${sItem.title}" already exists.` : undefined,
      });
    }

    // 5. Forms
    for (const fId of template.formTemplateIds) {
      const formTmpl = FORM_TEMPLATES[fId];
      if (formTmpl) {
        const isDup = existingFormTitles.has(formTmpl.title.toLowerCase().trim());
        preparedItems.push({
          kind: AIRecommendationItemKind.FORM,
          payload: {
            templateId: fId,
            title: formTmpl.title,
            description: formTmpl.description,
          },
          isDuplicate: isDup,
          duplicateReason: isDup ? `A form titled "${formTmpl.title}" already exists.` : undefined,
        });
      }
    }

    // Persist as an AIRecommendation with type "TEMPLATE" inside a transaction
    const inputHash = crypto
      .createHash("sha256")
      .update(`template:${event.id}:${template.slug}:${Date.now()}`)
      .digest("hex");

    const recommendation = await prisma.$transaction(async (tx) => {
      // Archive previous active template recommendations for this event
      await tx.aIRecommendation.updateMany({
        where: {
          eventId: event.id,
          type: "TEMPLATE",
          status: "ACTIVE",
        },
        data: {
          status: "ARCHIVED",
        },
      });

      const rec = await tx.aIRecommendation.create({
        data: {
          eventId: event.id,
          createdById: user.id,
          type: "TEMPLATE",
          promptVersion: "template-v1",
          provider: "template_registry",
          model: template.slug,
          inputHash,
          result: {
            templateSlug: template.slug,
            templateName: template.name,
          },
          status: "ACTIVE",
        },
      });

      for (const pItem of preparedItems) {
        await tx.aIRecommendationItem.create({
          data: {
            recommendationId: rec.id,
            kind: pItem.kind,
            payload: {
              ...(pItem.payload as object),
              isDuplicate: pItem.isDuplicate,
              duplicateReason: pItem.duplicateReason || null,
              deadlineInPast: pItem.deadlineInPast || false,
              disabled: pItem.disabled || false,
              disabledReason: pItem.disabledReason || null,
            },
            status: "SUGGESTED",
          },
        });
      }

      return rec;
    });

    // Record AuditLog: template applied (template slug and counts only, no PII)
    const { logAuditEvent } = await import("@/lib/audit");
    await logAuditEvent({
      userId: user.id,
      action: "template.applied",
      entityType: "EVENT",
      entityId: event.id,
      metadata: {
        templateSlug: template.slug,
        taskCount: template.tasks.length,
        vendorCount: template.vendorTypes.length,
        budgetCount: template.budgetSplit.length,
        scheduleCount: template.scheduleSkeleton.length,
        formCount: template.formTemplateIds.length,
      },
    });

    return {
      success: true,
      recommendationId: recommendation.id,
      templateName: template.name,
      templateSlug: template.slug,
      itemCount: preparedItems.length,
    };
  } catch (error) {
    logger.error("[applyTemplatePlanAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to apply template plan." };
  }
}
