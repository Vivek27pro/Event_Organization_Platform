import { z } from "zod";
import { getAIProvider } from "@/features/ai/provider";
import { checkAIUserRateLimit, checkAIEventRateLimit } from "@/features/ai/rate-limit";
import { requireUser, can } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import { logger } from "@/lib/logger";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Types & Zod Output Schema
// ─────────────────────────────────────────────────────────────────────────────

export interface ReadinessExplainInputCheck {
  id: string;
  label: string;
}

export interface ReadinessExplainContext {
  categoryName: string;
  mode: string;
  daysToStart: number | null;
  expectedAttendees: number;
  failedChecks: ReadinessExplainInputCheck[];
}

export const readinessExplainOutputSchema = z.object({
  tips: z
    .array(
      z.object({
        checkId: z.string().min(1).max(100),
        tip: z.string().min(5).max(250),
      })
    )
    .max(10),
});

export type ReadinessExplainOutput = z.infer<typeof readinessExplainOutputSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// 2. Pure Context Builder (Allowlist Only, Zero Personal Data)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pure function building strictly allowlisted context for AI Explain.
 * Excludes tasks, guests, vendors, documents, attendee data, emails, and phone numbers.
 */
export function buildReadinessExplainContext(facts: {
  categoryName: string;
  mode: string;
  daysToStart: number | null;
  expectedAttendees: number;
  failedChecks: ReadinessExplainInputCheck[];
}): string {
  // Only the allowlist of facts and failed check IDs + static labels
  const payload: ReadinessExplainContext = {
    categoryName: facts.categoryName,
    mode: facts.mode,
    daysToStart: facts.daysToStart,
    expectedAttendees: facts.expectedAttendees,
    failedChecks: facts.failedChecks.map((c) => ({
      id: c.id,
      label: c.label,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Pure Validation & Recovery Parser
// ─────────────────────────────────────────────────────────────────────────────

function stripCodeFences(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json\s*/, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```\s*/, "");
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.replace(/```$/, "");
  }
  return cleaned.trim();
}

function stripMarkup(str: string): string {
  return str.replace(/<[^>]*>/g, "").replace(/[<>{}\\]/g, "");
}

export function parseAndValidateReadinessExplainResponse(
  rawText: string,
  allowedCheckIds: string[]
): { success: boolean; tips: Record<string, string>; error?: string } {
  try {
    const stripped = stripCodeFences(rawText);
    const parsed = JSON.parse(stripped);

    const validated = readinessExplainOutputSchema.safeParse(parsed);
    if (!validated.success) {
      return { success: false, tips: {}, error: "Invalid AI tips structure." };
    }

    const allowedSet = new Set(allowedCheckIds);
    const tipsMap: Record<string, string> = {};

    for (const item of validated.data.tips) {
      // Drop unknown check IDs not in allowed set
      if (!allowedSet.has(item.checkId)) {
        continue;
      }
      tipsMap[item.checkId] = stripMarkup(item.tip.trim()).slice(0, 250);
    }

    return { success: true, tips: tipsMap };
  } catch {
    return { success: false, tips: {}, error: "Malformed JSON response from AI provider." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Server Action: Explain Readiness
// ─────────────────────────────────────────────────────────────────────────────

export async function explainReadinessAction(input: {
  eventId: string;
  failedChecks: ReadinessExplainInputCheck[];
}) {
  try {
    const user = await requireUser();

    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: {
        category: true,
        members: true,
      },
    });

    if (!event || !can(user, "readiness.use", event)) {
      return { success: false, error: "Forbidden: Access denied." };
    }

    // Share 8A per-user and per-event rate limits
    const userRate = checkAIUserRateLimit(user.id);
    if (!userRate.success) {
      return { success: false, error: userRate.error };
    }

    const eventRate = checkAIEventRateLimit(event.id);
    if (!eventRate.success) {
      return { success: false, error: eventRate.error };
    }

    let provider;
    try {
      provider = getAIProvider();
    } catch {
      return { success: false, error: "AI is not configured." };
    }

    let daysToStart: number | null = null;
    if (event.startsAt) {
      daysToStart = Math.ceil(
        (event.startsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
    }

    const allowedCheckIds = input.failedChecks.map((c) => c.id);
    const contextPrompt = buildReadinessExplainContext({
      categoryName: event.category?.name || "Event",
      mode: event.mode,
      daysToStart,
      expectedAttendees: event.expectedAttendees || 0,
      failedChecks: input.failedChecks.slice(0, 10),
    });

    const systemPrompt = `You are an event management expert assistant. The user provides non-personal event facts and a list of failed readiness checks.
Return actionable, friendly tips (max 250 chars each) explaining how to resolve each failed check.
Output MUST be strict JSON matching this schema:
{
  "tips": [
    { "checkId": "id_from_input", "tip": "Actionable guidance string..." }
  ]
}
Do NOT include any personal data or markup. Output JSON only.`;

    let result = await provider.generateStructured({
      system: systemPrompt,
      user: contextPrompt,
      schemaName: "readiness_explain",
    });

    let validated = parseAndValidateReadinessExplainResponse(
      result.rawText,
      allowedCheckIds
    );

    // One retry on JSON parse failure
    if (!validated.success) {
      result = await provider.generateStructured({
        system: systemPrompt + " Please output pure JSON only, without markdown fences or explanations.",
        user: contextPrompt,
        schemaName: "readiness_explain",
      });
      validated = parseAndValidateReadinessExplainResponse(
        result.rawText,
        allowedCheckIds
      );
    }

    if (!validated.success) {
      return {
        success: false,
        error: "Could not generate guidance tips at this time. Please try again.",
      };
    }

    // Audit log (strict privacy: counts and provider name ONLY, zero prompts/texts)
    await logAuditEvent({
      userId: user.id,
      action: "ai:readiness_explained",
      entityType: "EVENT",
      entityId: event.id,
      metadata: {
        provider: provider.name,
        checkCount: Object.keys(validated.tips).length,
      },
    });

    return {
      success: true,
      tips: validated.tips,
      provider: provider.name,
    };
  } catch (error) {
    logger.error("[explainReadinessAction] Error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Failed to generate AI guidance tips." };
  }
}
