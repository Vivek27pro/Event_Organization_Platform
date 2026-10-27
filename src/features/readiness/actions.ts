"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { requireUser, can } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { buildEventReadinessFacts } from "./facts";
import { evaluateReadiness, READINESS_CATALOG, getCategoryVendorChecks } from "./catalog";
import { checkReadinessRateLimit } from "./rate-limit";
import { calculateTaskDeadline } from "@/features/ai/math";
import { findTaskDuplicate, isVendorDuplicate, isFormTemplateDuplicate } from "@/features/ai/duplicates";
import { generateEventTimeline } from "@/features/timeline/generator";
import { AIRecommendationItemKind, TaskPriority } from "@prisma/client";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Calculate & Save Event Readiness Snapshot
// ─────────────────────────────────────────────────────────────────────────────

export async function calculateEventReadinessAction(eventId: string) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    // Rate limit: 30 checks per user per hour
    const rateCheck = checkReadinessRateLimit(user.id);
    if (!rateCheck.success) {
      return { success: false, error: rateCheck.error };
    }

    const facts = await buildEventReadinessFacts(eventId);
    if (!facts) {
      return { success: false, error: "Event not found." };
    }

    const result = evaluateReadiness(facts);

    // Fetch previous latest snapshot to compute score difference
    const previousSnapshot = await prisma.readinessSnapshot.findFirst({
      where: { eventId },
      orderBy: { createdAt: "desc" },
    });

    const scoreDiff =
      previousSnapshot &&
      previousSnapshot.score !== null &&
      result.score !== null
        ? result.score - previousSnapshot.score
        : null;

    // Create new snapshot
    const snapshot = await prisma.readinessSnapshot.create({
      data: {
        eventId,
        createdById: user.id,
        score: result.score,
        passedCount: result.passedCount,
        applicableCount: result.applicableCount,
        failedIds: result.failedIds,
      },
    });

    // Enforce 50-snapshot cap per event (delete older snapshots)
    const oldSnapshots = await prisma.readinessSnapshot.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      skip: 50,
      select: { id: true },
    });

    if (oldSnapshots.length > 0) {
      await prisma.readinessSnapshot.deleteMany({
        where: {
          id: { in: oldSnapshots.map((s) => s.id) },
        },
      });
    }

    revalidatePath(`/dashboard/events/${eventId}/readiness`);
    revalidatePath(`/dashboard/events/${eventId}`);

    return {
      success: true,
      result,
      scoreDiff,
      snapshot: {
        id: snapshot.id,
        score: snapshot.score,
        passedCount: snapshot.passedCount,
        applicableCount: snapshot.applicableCount,
        createdAt: snapshot.createdAt.toISOString(),
      },
    };
  } catch (error) {
    logger.error("[calculateEventReadinessAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to calculate event readiness." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Get Latest Snapshot & History
// ─────────────────────────────────────────────────────────────────────────────

export async function getLatestReadinessSnapshotAction(eventId: string) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const facts = await buildEventReadinessFacts(eventId);
    if (!facts) {
      return { success: false, error: "Event not found." };
    }

    const result = evaluateReadiness(facts);

    const snapshots = await prisma.readinessSnapshot.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      take: 2,
    });

    const latest = snapshots[0] || null;
    const previous = snapshots[1] || null;

    const scoreDiff =
      latest && previous && latest.score !== null && previous.score !== null
        ? latest.score - previous.score
        : null;

    return {
      success: true,
      facts,
      result,
      latestSnapshot: latest
        ? {
            id: latest.id,
            score: latest.score,
            passedCount: latest.passedCount,
            applicableCount: latest.applicableCount,
            createdAt: latest.createdAt.toISOString(),
          }
        : null,
      scoreDiff,
    };
  } catch (error) {
    logger.error("[getLatestReadinessSnapshotAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to load latest snapshot." };
  }
}

export async function getReadinessHistoryAction(eventId: string) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: { members: true },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const snapshots = await prisma.readinessSnapshot.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    return {
      success: true,
      history: snapshots.map((s) => ({
        id: s.id,
        score: s.score,
        passedCount: s.passedCount,
        applicableCount: s.applicableCount,
        createdAt: s.createdAt.toISOString(),
        createdByName: s.createdBy.name || "Organizer",
      })),
    };
  } catch (error) {
    logger.error("[getReadinessHistoryAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to load history." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Generate Fix Items for Missing Checks
// ─────────────────────────────────────────────────────────────────────────────

export async function generateFixItemsAction(input: {
  eventId: string;
  checkId: string;
}) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        category: true,
        tasks: true,
        vendors: true,
        forms: true,
        members: true,
      },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    const staticChecks = READINESS_CATALOG;
    const vendorChecks = getCategoryVendorChecks(event.category?.slug || "");
    const allChecks = [...staticChecks, ...vendorChecks];

    const targetCheck = allChecks.find((c) => c.id === input.checkId);
    if (!targetCheck || !targetCheck.fixDefinition) {
      return { success: false, error: "No automated fix available for this check." };
    }

    const now = new Date();
    const fixItems = targetCheck.fixDefinition.items;

    // Check duplicates and compute relative deadlines
    const preparedItems: Array<{
      kind: AIRecommendationItemKind;
      payload: Record<string, unknown>;
      isDuplicate: boolean;
      duplicateReason?: string;
      deadlineInPast?: boolean;
    }> = [];

    for (const item of fixItems) {
      if (item.kind === "TASK") {
        const { deadline, isPast } = calculateTaskDeadline(
          event.startsAt,
          item.payload.daysBeforeEvent,
          now
        );
        const matchedDup = findTaskDuplicate(
          item.payload.title,
          event.tasks.map((t) => t.title)
        );

        preparedItems.push({
          kind: "TASK",
          payload: {
            title: item.payload.title,
            description: item.payload.description || "",
            priority: item.payload.priority,
            daysBeforeEvent: item.payload.daysBeforeEvent,
            deadline: deadline ? deadline.toISOString() : null,
          },
          isDuplicate: Boolean(matchedDup),
          duplicateReason: matchedDup ? `Similar to existing task: "${matchedDup}"` : undefined,
          deadlineInPast: isPast,
        });
      } else if (item.kind === "VENDOR") {
        const isDup = isVendorDuplicate(
          item.payload.serviceType,
          event.vendors.map((v) => v.serviceType.toString())
        );

        preparedItems.push({
          kind: "VENDOR",
          payload: {
            serviceType: item.payload.serviceType,
            reason: item.payload.reason,
            suggestedName: `To be decided: ${item.payload.serviceType}`,
            estimatedCostPaise: 0,
          },
          isDuplicate: isDup,
          duplicateReason: isDup ? `A vendor for ${item.payload.serviceType} already exists.` : undefined,
        });
      } else if (item.kind === "FORM") {
        const isDup = isFormTemplateDuplicate(
          item.payload.templateId,
          event.forms.map((f) => f.title)
        );

        preparedItems.push({
          kind: "FORM",
          payload: {
            templateId: item.payload.templateId,
            reason: item.payload.reason,
          },
          isDuplicate: isDup,
          duplicateReason: isDup ? `Form matching template already exists.` : undefined,
        });
      }
    }

    // Persist as an AIRecommendation with type "CHECK"
    const inputHash = crypto
      .createHash("sha256")
      .update(`fix:${input.eventId}:${input.checkId}:${Date.now()}`)
      .digest("hex");

    const recommendation = await prisma.$transaction(async (tx) => {
      const rec = await tx.aIRecommendation.create({
        data: {
          eventId: event.id,
          createdById: user.id,
          type: "CHECK",
          promptVersion: "fix-v1",
          provider: "rule_engine",
          model: "deterministic",
          inputHash,
          result: {
            checkId: input.checkId,
            actionLabel: targetCheck.fixDefinition?.actionLabel,
          },
          status: "ACTIVE",
        },
      });

      for (const pItem of preparedItems) {
        await tx.aIRecommendationItem.create({
          data: {
            recommendationId: rec.id,
            kind: pItem.kind,
            payload: pItem.payload as object,
            status: "SUGGESTED",
          },
        });
      }

      return rec;
    });

    const items = await prisma.aIRecommendationItem.findMany({
      where: { recommendationId: recommendation.id },
      orderBy: { id: "asc" },
    });

    // Map prepared metadata to returned items
    const returnedItems = items.map((it, idx) => {
      const prep = preparedItems[idx];
      return {
        id: it.id,
        kind: it.kind,
        payload: it.payload,
        status: it.status,
        isDuplicate: prep?.isDuplicate || false,
        duplicateReason: prep?.duplicateReason,
        deadlineInPast: prep?.deadlineInPast,
      };
    });

    return {
      success: true,
      recommendationId: recommendation.id,
      actionLabel: targetCheck.fixDefinition.actionLabel,
      items: returnedItems,
    };
  } catch (error) {
    logger.error("[generateFixItemsAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to generate fix suggestions." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Generate Timeline Milestone Tasks
// ─────────────────────────────────────────────────────────────────────────────

export async function generateTimelineMilestoneTasksAction(input: {
  eventId: string;
  milestoneDaysBefore?: number;
  taskTitles?: string[];
}) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        category: true,
        tasks: true,
        members: true,
      },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    if (!event.startsAt) {
      return { success: false, error: "Event start date is required to generate milestone tasks." };
    }

    const timeline = generateEventTimeline(
      event.startsAt,
      new Date(),
      event.category?.slug || "",
      event.mode
    );

    // Pick milestone(s)
    const targetMilestones = input.milestoneDaysBefore !== undefined
      ? timeline.milestones.filter((m) => m.daysBefore === input.milestoneDaysBefore)
      : timeline.milestones.filter((m) => !m.isPassed);

    const proposedTasks: Array<{
      title: string;
      description?: string;
      priority: TaskPriority;
      deadline: Date | null;
    }> = [];

    for (const ms of targetMilestones) {
      for (const t of ms.tasks) {
        if (!input.taskTitles || input.taskTitles.includes(t.title)) {
          proposedTasks.push({
            title: t.title,
            description: t.description,
            priority: t.priority,
            deadline: t.deadline,
          });
        }
      }
    }

    if (proposedTasks.length === 0) {
      return { success: false, error: "No tasks to create for this milestone." };
    }

    const inputHash = crypto
      .createHash("sha256")
      .update(`timeline:${input.eventId}:${input.milestoneDaysBefore ?? "all"}:${Date.now()}`)
      .digest("hex");

    const recommendation = await prisma.$transaction(async (tx) => {
      const rec = await tx.aIRecommendation.create({
        data: {
          eventId: event.id,
          createdById: user.id,
          type: "TIMELINE",
          promptVersion: "timeline-v1",
          provider: "rule_engine",
          model: "deterministic",
          inputHash,
          result: {
            milestoneDaysBefore: input.milestoneDaysBefore,
            taskCount: proposedTasks.length,
          },
          status: "ACTIVE",
        },
      });

      for (const task of proposedTasks) {
        const matchedDup = findTaskDuplicate(
          task.title,
          event.tasks.map((t) => t.title)
        );

        await tx.aIRecommendationItem.create({
          data: {
            recommendationId: rec.id,
            kind: "TASK",
            payload: {
              title: task.title,
              description: task.description || "",
              priority: task.priority,
              deadline: task.deadline ? task.deadline.toISOString() : null,
              isDuplicate: Boolean(matchedDup),
              duplicateReason: matchedDup ? `Similar to existing task: "${matchedDup}"` : undefined,
            },
            status: "SUGGESTED",
          },
        });
      }

      return rec;
    });

    const items = await prisma.aIRecommendationItem.findMany({
      where: { recommendationId: recommendation.id },
      orderBy: { id: "asc" },
    });

    return {
      success: true,
      recommendationId: recommendation.id,
      items: items.map((it) => {
        const payload = it.payload as Record<string, unknown>;
        return {
          id: it.id,
          kind: it.kind,
          payload: it.payload,
          status: it.status,
          isDuplicate: Boolean(payload.isDuplicate),
          duplicateReason: payload.duplicateReason as string | undefined,
        };
      }),
    };
  } catch (error) {
    logger.error("[generateTimelineMilestoneTasksAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to generate timeline tasks." };
  }
}
