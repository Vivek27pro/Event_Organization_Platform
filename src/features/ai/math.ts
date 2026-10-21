/**
 * Calculates a task deadline based on event start time minus daysBeforeEvent.
 * If the resulting date is already in the past, sets deadline to null and flags isPast = true.
 */
export function calculateTaskDeadline(
  eventStart: Date | string | null | undefined,
  daysBeforeEvent: number,
  now: Date = new Date()
): { deadline: Date | null; isPast: boolean } {
  if (!eventStart) {
    return { deadline: null, isPast: false };
  }

  const startTime = new Date(eventStart).getTime();
  if (isNaN(startTime)) {
    return { deadline: null, isPast: false };
  }

  const computedMs = startTime - Math.max(0, daysBeforeEvent) * 24 * 60 * 60 * 1000;
  const computedDate = new Date(computedMs);

  if (computedDate.getTime() < now.getTime()) {
    return { deadline: null, isPast: true };
  }

  return { deadline: computedDate, isPast: false };
}

/**
 * Calculates planned paise allocation from total budget paise and percentage.
 */
export function calculateBudgetPaiseAllocation(
  totalBudgetPaise: number | null | undefined,
  percent: number
): number {
  if (!totalBudgetPaise || totalBudgetPaise <= 0 || percent <= 0) {
    return 0;
  }
  return Math.round((totalBudgetPaise * Math.min(100, Math.max(0, percent))) / 100);
}
