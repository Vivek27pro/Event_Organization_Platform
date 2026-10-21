export interface TimelineTaskTemplate {
  title: string;
  description?: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  category?: string;
  isVenueSpecific?: boolean; // Set true for venue/parking/physical tasks to omit in ONLINE events
}

export interface MilestoneTemplate {
  daysBefore: number; // e.g. 90, 60, 30, 14, 7, 1, 0, -1
  title: string;
  description: string;
  baseTasks: TimelineTaskTemplate[];
}

export interface GeneratedMilestone {
  daysBefore: number;
  date: Date;
  dateFormatted: string;
  title: string;
  description: string;
  isPassed: boolean;
  isToday: boolean;
  isMergedThisWeek?: boolean;
  tasks: Array<TimelineTaskTemplate & { deadline: Date | null }>;
}

export interface TimelineResult {
  milestones: GeneratedMilestone[];
  isCompressed: boolean;
  isFinished: boolean;
  isOngoing: boolean;
  daysToEvent: number | null;
  summaryMessage: string;
}
