import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { FormsListView, type FormListItem } from "@/components/forms/forms-list-view";

interface FormsPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventFormsPage({ params }: FormsPageProps) {
  const { id } = await params;
  const user = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, user.id);
  } catch {
    notFound();
  }

  const { event } = eventData;

  // Check read permission: OWNER, MANAGER, GUEST_MANAGER
  if (!can(user, "form:read", event)) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <h3 className="text-base font-semibold text-foreground">Access Restricted</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view forms for this event.
        </p>
      </div>
    );
  }

  const canManage = can(user, "form:create", event);

  const rawForms = await prisma.form.findMany({
    where: { eventId: id },
    include: {
      fields: { select: { id: true } },
      _count: { select: { responses: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const forms: FormListItem[] = rawForms.map((f) => ({
    id: f.id,
    eventId: f.eventId,
    title: f.title,
    description: f.description,
    status: f.status,
    publicId: f.publicId,
    closesAt: f.closesAt,
    maxResponses: f.maxResponses,
    createdAt: f.createdAt,
    fieldCount: f.fields.length,
    responseCount: f._count.responses,
  }));

  return (
    <FormsListView
      eventId={id}
      forms={forms}
      canManage={canManage}
    />
  );
}
