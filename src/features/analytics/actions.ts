"use server";

import { requireUser, requireEventMember } from "@/lib/permissions";
import { AnalyticsDateRange } from "./calculations";
import { computeEventAnalytics, EventAnalyticsData } from "./queries";

export type {
  EventAnalyticsData,
  RegistrationsSectionData,
  TicketsSectionData,
  FormsSectionData,
  TasksSectionData,
  VendorsBudgetSectionData,
} from "./queries";

/**
 * Returns event analytics data strictly filtered by the session user's role permissions.
 * Sections the user is unauthorized to view are returned as null on the server.
 */
export async function getEventAnalyticsAction(
  eventId: string,
  range: AnalyticsDateRange = "30d"
): Promise<EventAnalyticsData | null> {
  const sessionUser = await requireUser();
  const { event, role } = await requireEventMember(eventId, sessionUser.id);

  return computeEventAnalytics({
    eventId: event.id,
    role,
    range,
  });
}
