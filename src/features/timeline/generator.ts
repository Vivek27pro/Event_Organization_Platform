import { EventMode } from "@prisma/client";
import { BASE_MILESTONES, CATEGORY_EXTRA_TASKS } from "./templates";
import { GeneratedMilestone, TimelineResult, TimelineTaskTemplate } from "./types";

/**
 * Calculates a pure date at midnight UTC for clean whole-day arithmetic,
 * avoiding timezone DST jumps and leap-year drift.
 */
function toUtcMidnight(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export interface GenerateTimelineOptions {
  startsAt: Date | string | null | undefined;
  now?: Date | string;
  nowInput?: Date | string;
  categorySlug?: string;
  mode?: EventMode;
}

export function generateEventTimeline(
  startsAtOrOptions: Date | string | null | undefined | GenerateTimelineOptions,
  nowInputParam?: Date | string,
  categorySlugParam?: string,
  modeParam?: EventMode
): TimelineResult {
  let startsAt: Date | string | null | undefined;
  let nowInput: Date | string = new Date();
  let categorySlug: string = "";
  let mode: EventMode = "IN_PERSON";

  if (
    startsAtOrOptions !== null &&
    typeof startsAtOrOptions === "object" &&
    !(startsAtOrOptions instanceof Date)
  ) {
    const opts = startsAtOrOptions as GenerateTimelineOptions;
    startsAt = opts.startsAt;
    nowInput = opts.now ?? opts.nowInput ?? new Date();
    categorySlug = opts.categorySlug ?? "";
    mode = opts.mode ?? "IN_PERSON";
  } else {
    startsAt = startsAtOrOptions as Date | string | null | undefined;
    nowInput = nowInputParam ?? new Date();
    categorySlug = categorySlugParam ?? "";
    mode = modeParam ?? "IN_PERSON";
  }

  if (!startsAt) {
    return {
      milestones: [],
      isCompressed: false,
      isFinished: false,
      isOngoing: false,
      daysToEvent: null,
      summaryMessage: "Schedule an event start date to generate your tailored planning timeline.",
    };
  }

  const startDate = typeof startsAt === "string" ? new Date(startsAt) : startsAt;
  const nowDate = typeof nowInput === "string" ? new Date(nowInput) : nowInput;

  if (isNaN(startDate.getTime()) || isNaN(nowDate.getTime())) {
    return {
      milestones: [],
      isCompressed: false,
      isFinished: false,
      isOngoing: false,
      daysToEvent: null,
      summaryMessage: "Invalid date provided.",
    };
  }

  const startMidnight = toUtcMidnight(startDate);
  const nowMidnight = toUtcMidnight(nowDate);

  // Exact whole-day difference
  const msDiff = startMidnight - nowMidnight;
  const daysToEvent = Math.round(msDiff / (1000 * 60 * 60 * 24));

  // Case 1: Event already finished (more than 1 day past)
  if (daysToEvent < -1) {
    return {
      milestones: [],
      isCompressed: false,
      isFinished: true,
      isOngoing: false,
      daysToEvent,
      summaryMessage: "This event has already concluded. Milestone planning is complete.",
    };
  }

  // Case 2: Event is happening today or in final wrap-up
  const isOngoing = daysToEvent === 0 || daysToEvent === -1;

  // Case 3: Compressed timeline if starting in under 30 days
  const isCompressed = daysToEvent > 0 && daysToEvent < 30;

  // Match category slug for extra tasks
  const matchedCategoryKey = Object.keys(CATEGORY_EXTRA_TASKS).find((cat) =>
    categorySlug.toLowerCase().includes(cat)
  );
  const categoryExtras = matchedCategoryKey ? CATEGORY_EXTRA_TASKS[matchedCategoryKey] : null;

  const generatedMilestones: GeneratedMilestone[] = [];
  const mergedThisWeekTasks: Array<TimelineTaskTemplate & { deadline: Date | null }> = [];

  for (const template of BASE_MILESTONES) {
    // Milestone exact date = event start - daysBefore
    const milestoneMidnight = startMidnight - template.daysBefore * (24 * 60 * 60 * 1000);
    const milestoneDate = new Date(milestoneMidnight);

    const isPassed = milestoneMidnight < nowMidnight;
    const isToday = milestoneMidnight === nowMidnight;

    // Filter tasks for online events
    let allTaskTemplates = [...template.baseTasks];
    if (categoryExtras && categoryExtras[template.daysBefore]) {
      allTaskTemplates.push(...categoryExtras[template.daysBefore]);
    }

    if (mode === "ONLINE") {
      allTaskTemplates = allTaskTemplates.filter((t) => !t.isVenueSpecific);
    }

    // If milestone is already in the past, its tasks are NOT proposed
    const tasksForMilestone: Array<TimelineTaskTemplate & { deadline: Date | null }> = isPassed
      ? []
      : allTaskTemplates.map((t) => ({
          ...t,
          deadline: milestoneDate,
        }));

    // If compressed (<30 days), milestones that were originally >= 30 days out (e.g. 90d, 60d, 30d)
    // are merged into "This Week" so organizers get their foundational setup tasks immediately.
    if (isCompressed && template.daysBefore >= 30) {
      const consolidatedTasks = allTaskTemplates.map((t) => ({
        ...t,
        deadline: new Date(nowMidnight + 3 * 24 * 60 * 60 * 1000), // Due in 3 days
      }));
      mergedThisWeekTasks.push(...consolidatedTasks);
      continue;
    }

    generatedMilestones.push({
      daysBefore: template.daysBefore,
      date: milestoneDate,
      dateFormatted: formatDate(milestoneDate),
      title: template.title,
      description: template.description,
      isPassed,
      isToday,
      tasks: tasksForMilestone,
    });
  }

  // If in compressed mode, prepend the consolidated "This Week" milestone
  if (isCompressed && mergedThisWeekTasks.length > 0) {
    const thisWeekDate = new Date(nowMidnight);
    generatedMilestones.unshift({
      daysBefore: daysToEvent,
      date: thisWeekDate,
      dateFormatted: formatDate(thisWeekDate),
      title: "This Week: Immediate Foundations",
      description: "Accelerated kickoff tasks merged from earlier planning phases.",
      isPassed: false,
      isToday: true,
      isMergedThisWeek: true,
      tasks: mergedThisWeekTasks,
    });
  }

  let summaryMessage = `Milestone timeline generated for ${daysToEvent} days until event.`;
  if (isOngoing) {
    summaryMessage = "Event day execution: focus on live door operations and stage management.";
  } else if (isCompressed) {
    summaryMessage = "Compressed timeline: Event is starting in under 30 days. Earlier planning tasks have been consolidated into This Week.";
  }

  return {
    milestones: generatedMilestones,
    isCompressed,
    isFinished: false,
    isOngoing,
    daysToEvent,
    summaryMessage,
  };
}
