"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { ReportReasonCategory } from "@prisma/client";

const reportSchema = z.object({
  publicSlug: z.string().min(1),
  reasonCategory: z.nativeEnum(ReportReasonCategory),
  details: z.string().max(500).optional().nullable(),
  honeypot: z.string().optional().nullable(),
});

export type SubmitEventReportInput = z.infer<typeof reportSchema>;

export interface SubmitEventReportResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Strips HTML tags and collapses redundant whitespace to guarantee pure plain-text storage.
 */
function sanitizePlainText(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/[^\S\r\n]+/g, " ")
    .trim();
}

/**
 * Public action to report an event from the /e/[publicSlug] page.
 * Requires no authentication, collects zero reporter PII, and applies anti-abuse limits.
 */
export async function submitEventReportAction(
  rawInput: SubmitEventReportInput
): Promise<SubmitEventReportResult> {
  try {
    const parsed = reportSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid report input.",
      };
    }

    // 1. Silent Honeypot Defense
    if (parsed.data.honeypot && parsed.data.honeypot.trim().length > 0) {
      return {
        success: true,
        message: "Thank you for your report. Our trust & safety team has received it.",
      };
    }

    // 2. Resolve Event by Slug
    const event = await prisma.event.findUnique({
      where: { publicSlug: parsed.data.publicSlug },
      select: { id: true, name: true },
    });

    if (!event) {
      return {
        success: false,
        error: "Event not found.",
      };
    }

    // 3. Rate Limiting by IP: 3 per IP per hour, 1 per IP per event per day
    const reqHeaders = await headers();
    const clientIp = getClientIp(reqHeaders);

    const hourlyIpCheck = await checkRateLimit(`report-ip:${clientIp}`, 3, 3_600_000);
    if (!hourlyIpCheck.success) {
      return {
        success: false,
        error: "Too many reports submitted from your connection. Please wait an hour before submitting again.",
      };
    }

    const dailyEventIpCheck = await checkRateLimit(
      `report-ip-event:${clientIp}:${event.id}`,
      1,
      86_400_000
    );
    if (!dailyEventIpCheck.success) {
      return {
        success: true,
        message: "You have already submitted a report for this event. Our team is reviewing it.",
      };
    }

    // 4. Open Reports Cap: max 50 OPEN reports per event
    const openReportsCount = await prisma.report.count({
      where: { eventId: event.id, status: "OPEN" },
    });

    if (openReportsCount >= 50) {
      return {
        success: true,
        message: "This event has already been flagged for review by our moderation team. Thank you.",
      };
    }

    // 5. Sanitize plain text details
    const sanitizedDetails = parsed.data.details
      ? sanitizePlainText(parsed.data.details).slice(0, 500)
      : null;

    // 6. Create Report record (Zero Reporter Identity or Email collected)
    await prisma.report.create({
      data: {
        eventId: event.id,
        reasonCategory: parsed.data.reasonCategory,
        details: sanitizedDetails,
        status: "OPEN",
      },
    });

    return {
      success: true,
      message: "Thank you for reporting this event. Our trust & safety team will review it.",
    };
  } catch (err) {
    logger.error("[submitEventReportAction] Error", {
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      success: false,
      error: "Unable to submit report. Please try again later.",
    };
  }
}
