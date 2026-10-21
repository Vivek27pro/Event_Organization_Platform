import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember } from "@/lib/permissions";
import { getAIProvider } from "@/features/ai/provider";
import { getAIRecommendationAction, getRecommendationHistoryAction } from "@/features/ai/actions";
import { AIPlanWorkspace } from "@/components/ai/ai-plan-workspace";

export default async function EventAIPage({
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
  const isAuthorized = role === "OWNER" || role === "MANAGER";

  if (!isAuthorized) {
    notFound();
  }

  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      requirementsText: true,
      description: true,
      aiRecommendations: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!event) {
    notFound();
  }

  let isLocalProvider = true;
  let providerName = "mock";

  try {
    const provider = getAIProvider();
    isLocalProvider = provider.isLocal;
    providerName = provider.name;
  } catch {
    isLocalProvider = false;
    providerName = "unconfigured";
  }

  const initialDescription = event.requirementsText || event.description || "";
  const initialActiveRecommendationId = event.aiRecommendations[0]?.id || null;

  let initialRecommendation = null;
  if (initialActiveRecommendationId) {
    const recRes = await getAIRecommendationAction(initialActiveRecommendationId);
    if (recRes.success && recRes.recommendation) {
      initialRecommendation = recRes.recommendation;
    }
  }

  const histRes = await getRecommendationHistoryAction(id);
  const initialHistory = histRes.success && histRes.history ? histRes.history : [];

  return (
    <AIPlanWorkspace
      eventId={event.id}
      eventName={event.name}
      initialDescription={initialDescription}
      isLocalProvider={isLocalProvider}
      providerName={providerName}
      initialRecommendation={initialRecommendation}
      initialHistory={initialHistory}
    />
  );
}
