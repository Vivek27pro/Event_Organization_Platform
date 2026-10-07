import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, requireEventMember, can } from "@/lib/permissions";
import { FormBuilderView } from "@/components/forms/form-builder-view";

interface FormBuilderPageProps {
  params: Promise<{ id: string; formId: string }>;
}

export default async function FormBuilderPage({ params }: FormBuilderPageProps) {
  const { id, formId } = await params;
  const user = await requireUser();

  let eventData;
  try {
    eventData = await requireEventMember(id, user.id);
  } catch {
    notFound();
  }

  const { event } = eventData;

  if (!can(user, "form:read", event)) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <h3 className="text-base font-semibold text-foreground">Access Restricted</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view or edit this form.
        </p>
      </div>
    );
  }

  const form = await prisma.form.findUnique({
    where: { id: formId },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      _count: { select: { responses: true } },
    },
  });

  if (!form || form.eventId !== id) {
    notFound();
  }

  const canManage = can(user, "form:update", event);

  return (
    <FormBuilderView
      eventId={id}
      eventName={event.name}
      initialForm={form}
      canManage={canManage}
    />
  );
}
