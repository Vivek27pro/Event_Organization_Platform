import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { buildEventReadinessFacts } from "@/features/readiness/facts";
import { evaluateReadiness } from "@/features/readiness/catalog";
import { generateEventTimeline } from "@/features/timeline/generator";
import { getAIProvider } from "@/features/ai/provider";
import { ReadinessWorkspace } from "@/components/readiness/readiness-workspace";

export default async function EventReadinessPage({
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

  const { role, event } = memberData;
  const isAuthorized = role === "OWNER" || role === "MANAGER";

  if (!isAuthorized || !can(sessionUser, "readiness.use", event)) {
    notFound();
  }

  const facts = await buildEventReadinessFacts(id);
  if (!facts) {
    notFound();
  }

  const result = evaluateReadiness(facts);

  // Fetch recent snapshots to compute score diff and history
  const snapshots = await prisma.readinessSnapshot.findMany({
    where: { eventId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      createdBy: {
        select: { name: true, email: true },
      },
    },
  });

  const latest = snapshots[0] || null;
  const previous = snapshots[1] || null;

  const scoreDiff =
    latest && previous && latest.score !== null && previous.score !== null
      ? latest.score - previous.score
      : null;

  const timeline = generateEventTimeline(
    facts.startsAt,
    new Date(),
    facts.categorySlug,
    facts.mode
  );

  let isAIConfigured = true;
  try {
    getAIProvider();
  } catch {
    isAIConfigured = false;
  }

  return (
    <ReadinessWorkspace
      eventId={event.id}
      eventName={event.name}
      initialFacts={facts}
      initialResult={result}
      initialTimeline={timeline}
      initialLatestSnapshot={
        latest
          ? {
              id: latest.id,
              score: latest.score,
              passedCount: latest.passedCount,
              applicableCount: latest.applicableCount,
              createdAt: latest.createdAt.toISOString(),
            }
          : null
      }
      initialScoreDiff={scoreDiff}
      initialHistory={snapshots.map((s) => ({
        id: s.id,
        score: s.score,
        passedCount: s.passedCount,
        applicableCount: s.applicableCount,
        createdAt: s.createdAt.toISOString(),
        createdByName: s.createdBy.name || "Organizer",
      }))}
      isAIConfigured={isAIConfigured}
    />
  );
}
