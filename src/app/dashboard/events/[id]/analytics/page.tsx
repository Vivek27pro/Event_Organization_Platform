import { notFound } from "next/navigation";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { getEventAnalyticsAction } from "@/features/analytics/actions";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default async function EventAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessionUser = await requireUser();

  let memberData;
  try {
    memberData = await requireEventMember(id, sessionUser.id);
  } catch {
    notFound();
  }

  const { role } = memberData;
  const isAuthorized =
    role === "OWNER" ||
    role === "MANAGER" ||
    role === "FINANCE" ||
    role === "GUEST_MANAGER";

  if (!isAuthorized) {
    notFound();
  }

  const analyticsData = await getEventAnalyticsAction(id, "30d");
  if (!analyticsData) {
    notFound();
  }

  return <AnalyticsDashboard initialData={analyticsData} />;
}
