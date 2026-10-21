import { ReadinessFacts, ReadinessEvaluationResult } from "../readiness/types";
import { SmartNudge } from "./types";

/**
 * Pure rule-based engine generating up to 3 context-aware Smart Nudges for the event Control Center.
 * Operates with ZERO AI provider calls and costs nothing.
 */
export function getSmartNudges(
  facts: ReadinessFacts,
  readinessResult: ReadinessEvaluationResult | null,
  now: Date = new Date(),
  dismissedKeys: Set<string> = new Set()
): SmartNudge[] {
  if (isNaN(now.getTime())) return [];

  const nudges: SmartNudge[] = [];

  const daysLeft = facts.daysToStart;

  // 1. Celebratory Nudge (when readiness score is >= 90)
  if (readinessResult && readinessResult.score !== null && readinessResult.score >= 90) {
    const key = `celebration-score-${readinessResult.score}`;
    if (!dismissedKeys.has(key)) {
      nudges.push({
        key,
        message: `Outstanding preparation! Your event readiness score is ${readinessResult.score}%. You're in great shape for event day.`,
        linkPath: `/dashboard/events/${facts.id}/readiness`,
        priority: "LOW",
        category: "celebration",
      });
    }
  }

  // 2. Timeline-driven Milestone Nudges (based on real days left)
  if (daysLeft !== null && daysLeft > 0) {
    if (daysLeft > 60 && daysLeft <= 90) {
      const key = "timeline-milestone-90d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: `Your event is ${daysLeft} days away. This month: finalize your total budget ceiling and shortlist candidate venues.`,
          linkPath: `/dashboard/events/${facts.id}/readiness`,
          priority: "MEDIUM",
          category: "timeline",
        });
      }
    } else if (daysLeft > 30 && daysLeft <= 60) {
      const key = "timeline-milestone-60d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: `Your event is ${daysLeft} days away. Lock in primary vendor contracts and verify deposit deadlines this week.`,
          linkPath: `/dashboard/events/${facts.id}/vendors`,
          priority: "HIGH",
          category: "timeline",
        });
      }
    } else if (daysLeft > 14 && daysLeft <= 30) {
      const key = "timeline-milestone-30d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: `Your event is ${daysLeft} days away. Open ticket sales or share your attendee RSVP links now.`,
          linkPath: `/dashboard/events/${facts.id}/tickets`,
          priority: "HIGH",
          category: "timeline",
        });
      }
    } else if (daysLeft > 7 && daysLeft <= 14) {
      const key = "timeline-milestone-14d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: `Your event is ${daysLeft} days away. Confirm catering headcount and assign door check-in volunteers.`,
          linkPath: `/dashboard/events/${facts.id}/settings`,
          priority: "HIGH",
          category: "timeline",
        });
      }
    } else if (daysLeft > 1 && daysLeft <= 7) {
      const key = "timeline-milestone-7d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: `Your event is ${daysLeft} days away! Send the pre-event briefing with venue directions to confirmed attendees.`,
          linkPath: `/dashboard/events/${facts.id}/guests`,
          priority: "HIGH",
          category: "timeline",
        });
      }
    } else if (daysLeft === 1) {
      const key = "timeline-milestone-1d";
      if (!dismissedKeys.has(key)) {
        nudges.push({
          key,
          message: "Tomorrow is event day! Conduct a room walkthrough, test microphones, and pack check-in kits.",
          linkPath: `/dashboard/events/${facts.id}/readiness`,
          priority: "HIGH",
          category: "timeline",
        });
      }
    }
  } else if (daysLeft === 0) {
    const key = "timeline-event-day";
    if (!dismissedKeys.has(key)) {
      nudges.push({
        key,
        message: "Event day is here! Open door check-in to welcome arriving attendees.",
        linkPath: `/dashboard/events/${facts.id}/checkin`,
        priority: "HIGH",
        category: "timeline",
      });
    }
  }

  // 3. Top Missing Readiness Item Nudges (CRITICAL or IMPORTANT)
  if (readinessResult && readinessResult.missingChecks.length > 0) {
    const topMissing = readinessResult.missingChecks.find(
      (c) => c.severity === "CRITICAL" || c.severity === "IMPORTANT"
    );

    if (topMissing) {
      const key = `readiness-missing-${topMissing.id}`;
      if (!dismissedKeys.has(key)) {
        let msg = `Readiness attention: ${topMissing.label} is incomplete. ${topMissing.whyItMatters}`;
        // Keep message punchy
        if (msg.length > 160) {
          msg = `Readiness check: ${topMissing.label} needs your attention before event day.`;
        }

        const targetTab = topMissing.targetTab || "readiness";
        const linkPath = targetTab === "readiness"
          ? `/dashboard/events/${facts.id}/readiness`
          : targetTab === "edit"
          ? `/dashboard/events/${facts.id}/edit`
          : `/dashboard/events/${facts.id}/${targetTab}`;

        nudges.push({
          key,
          message: msg,
          linkPath,
          priority: topMissing.severity === "CRITICAL" ? "HIGH" : "MEDIUM",
          category: "readiness",
        });
      }
    }
  }

  // Priority sorting: HIGH first, then MEDIUM, then LOW
  const priorityOrder: Record<string, number> = {
    HIGH: 0,
    MEDIUM: 1,
    LOW: 2,
  };

  nudges.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  // Cap at 3 nudges maximum
  return nudges.slice(0, 3);
}
