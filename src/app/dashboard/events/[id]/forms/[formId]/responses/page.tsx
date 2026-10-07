import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { ResponsesView, type ResponseRecord } from "@/components/forms/responses-view";
import { type FieldSnapshotItem } from "@/features/forms/schemas";

interface ResponsesPageProps {
  params: Promise<{ id: string; formId: string }>;
}

export default async function FormResponsesPage({ params }: ResponsesPageProps) {
  const { id, formId } = await params;
  const user = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, user.id);
  } catch {
    notFound();
  }

  const { event } = eventData;

  if (!can(user, "form:response_read", event)) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <h3 className="text-base font-semibold text-foreground">Access Restricted</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view responses for this form.
        </p>
      </div>
    );
  }

  const form = await prisma.form.findUnique({
    where: { id: formId },
    select: {
      id: true,
      eventId: true,
      title: true,
      status: true,
      publicId: true,
      maxResponses: true,
    },
  });

  if (!form || form.eventId !== id) {
    notFound();
  }

  const rawResponses = await prisma.formResponse.findMany({
    where: { formId },
    orderBy: { submittedAt: "desc" },
  });

  const responses: ResponseRecord[] = rawResponses.map((r) => ({
    id: r.id,
    formId: r.formId,
    answers: r.answers as Record<string, unknown>,
    fieldsSnapshot: r.fieldsSnapshot as unknown as FieldSnapshotItem[],
    submittedAt: r.submittedAt,
  }));

  const canManage = can(user, "form:response_delete", event);

  return (
    <ResponsesView
      eventId={id}
      form={form}
      responses={responses}
      canManage={canManage}
    />
  );
}
